import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { createClient } from '@supabase/supabase-js'

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {}
  const raw = fs.readFileSync(filePath, 'utf8')
  const parsed = {}
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const idx = trimmed.indexOf('=')
    if (idx === -1) continue
    parsed[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim()
  }
  return parsed
}

function askQuestion(rl, question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer.trim()))
  })
}

function askHiddenPassword(promptText) {
  return new Promise((resolve) => {
    const stdin = process.stdin
    const stdout = process.stdout
    stdout.write(promptText)

    const onData = (charBuffer) => {
      const str = charBuffer.toString('utf8')
      if (str === '\r' || str === '\n' || str === '\r\n') {
        stdin.setRawMode?.(false)
        stdin.pause()
        stdin.removeListener('data', onData)
        stdout.write('\n')
        resolve(password)
      } else if (str === '\u0003') {
        stdout.write('\n')
        process.exit(1)
      } else if (str === '\u007f' || str === '\b') {
        if (password.length > 0) {
          password = password.slice(0, -1)
        }
      } else {
        password += str
      }
    }

    let password = ''
    if (stdin.isTTY) {
      stdin.setRawMode(true)
      stdin.resume()
      stdin.on('data', onData)
    } else {
      const rl = readline.createInterface({ input: stdin, output: stdout })
      rl.question('', (ans) => {
        rl.close()
        resolve(ans.trim())
      })
    }
  })
}

async function main() {
  const cwd = process.cwd()
  const localEnv = {
    ...loadEnvFile(path.join(cwd, '.env.local')),
    ...loadEnvFile(path.join(cwd, '.env.admin.local')),
  }

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    localEnv.NEXT_PUBLIC_SUPABASE_URL
  const adminKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    localEnv.SUPABASE_SECRET_KEY ||
    localEnv.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !adminKey) {
    console.error(
      'Erro: defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY) apenas na sessão local do terminal antes de executar este script.'
    )
    process.exit(1)
  }

  const supabaseAdmin = createClient(supabaseUrl, adminKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })

  try {
    console.log('\n=== GER — Provisionamento Único do Primeiro Administrador ===')
    const nome = await askQuestion(rl, 'Nome completo do administrador: ')
    const email = (await askQuestion(rl, 'E-mail do administrador: ')).toLowerCase()
    const executadoPor = await askQuestion(
      rl,
      'Nome do responsável pelo provisionamento: '
    )
    rl.close()

    if (nome.length < 2 || !email.includes('@') || executadoPor.length < 2) {
      console.error('Dados inválidos. Operação cancelada.')
      process.exit(1)
    }

    const password = await askHiddenPassword(
      'Senha temporária inicial (mín. 8 chars, letra + número): '
    )
    if (
      password.length < 8 ||
      !/[A-Za-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      console.error('A senha não atende aos requisitos mínimos de segurança.')
      process.exit(1)
    }

    // Cria usuário confirmado via Supabase Auth Admin API
    const { data: created, error: createErr } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nome },
      })

    if (createErr || !created.user) {
      console.error(
        'Falha ao criar identidade no Supabase Auth:',
        createErr?.message ?? 'Erro desconhecido'
      )
      process.exit(1)
    }

    const { data: adminUser, error: rpcErr } = await supabaseAdmin.rpc(
      'ger_bootstrap_primeiro_admin',
      {
        p_user_id: created.user.id,
        p_nome: nome,
        p_email: email,
        p_executado_por: executadoPor,
        p_trocar_senha: true,
      }
    )

    if (rpcErr) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id)
      console.error('Provisionamento recusado pelo banco:', rpcErr.message)
      process.exit(1)
    }

    console.log('\nPrimeiro administrador provisionado com sucesso!')
    console.log(`ID: ${adminUser.id}`)
    console.log(`E-mail: ${adminUser.email}`)
    console.log(
      'Troca obrigatória de senha habilitada para o primeiro acesso.'
    )
  } finally {
    rl.close()
  }
}

await main()
