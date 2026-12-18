import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const require = createRequire(import.meta.url)

// Loader síncrono em memória para importar diretamente os módulos TypeScript reais de src/ com alias @/
const moduleCache = new Map()

function resolveTsFile(specifier, fromDir) {
  let basePath
  if (specifier.startsWith('@/')) {
    basePath = path.join(repoRoot, 'src', specifier.slice(2))
  } else if (specifier.startsWith('./') || specifier.startsWith('../')) {
    basePath = path.resolve(fromDir, specifier)
  } else {
    return null
  }
  for (const candidate of [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    path.join(basePath, 'index.ts'),
  ]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate
    }
  }
  throw new Error(`Não foi possível resolver módulo TypeScript: ${specifier} (a partir de ${fromDir})`)
}

function loadTsModule(filePath) {
  if (moduleCache.has(filePath)) return moduleCache.get(filePath).exports
  const source = fs.readFileSync(filePath, 'utf8')
  const { outputText } = ts.transpileModule(source, {
    fileName: filePath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  })
  const mod = { exports: {} }
  moduleCache.set(filePath, mod)
  const dir = path.dirname(filePath)
  const localRequire = (spec) => {
    const resolved = resolveTsFile(spec, dir)
    if (resolved) return loadTsModule(resolved)
    return require(spec)
  }
  const fn = new Function('exports', 'require', 'module', '__filename', '__dirname', outputText)
  fn(mod.exports, localRequire, mod, filePath, dir)
  return mod.exports
}

const { buildAnimalTimeline } = loadTsModule(
  path.join(repoRoot, 'src', 'lib', 'consultas', 'timeline.ts')
)

function assertUniqueAndComplete(result, label) {
  assert.equal(
    result.totalEventos,
    result.cronologicos.length + result.legadosSemAno.length,
    `${label}: totalEventos deve ser a soma exata das duas seções`
  )
  const allKeys = [
    ...result.cronologicos.map((e) => e.key),
    ...result.legadosSemAno.map((e) => e.key),
  ]
  assert.equal(
    new Set(allKeys).size,
    allKeys.length,
    `${label}: não deve haver chaves duplicadas`
  )
}

function baseDetalhe(overrides = {}) {
  return {
    animal: {
      id: '00000000-0000-0000-0000-000000000001',
      sexo: 'F',
      categoria: 'SOLTEIRO',
      origem_cadastro: 'LEGADO',
      numero_matriz: null,
      mes_matriz: null,
      ano_matriz: null,
      dia_nascimento: 10,
      mes_nascimento: 2,
      data_nascimento_completa: null,
      nascimento_precisao: 'PARCIAL_DIA_MES',
      raca_id: 'r1',
      raca_nome: 'NELORE',
      raca_ativo: true,
      pasto_id: 'p1',
      pasto_nome: 'PASTO A',
      pasto_fazenda: 'FAZENDA A',
      pasto_ativo: true,
      mae_id: null,
      com_bezerro_ao_pe: false,
      crias_ao_pe_count: 0,
      crias_desmamadas_count: 0,
      crias_legadas_count: 0,
      total_crias_count: 0,
      created_at: '2026-12-16T15:19:30.740696+00:00',
      updated_at: '2026-12-16T15:19:30.740696+00:00',
    },
    mae: null,
    nascimento_proprio: null,
    desmame_proprio: null,
    crias: [],
    partos_como_mae: [],
    desmames_das_crias: [],
    movimentacoes: [],
    vacinacoes: [],
    ...overrides,
  }
}

const tests = []
const run = (name, fn) => tests.push({ name, fn })

// 1. Matriz 965 real (05/2000 abaixo de dez/2026; 10/12 sem ano separado)
run('01. Matriz 965 real: 05/2000 após eventos de dez/2026 e 10/12 separado', () => {
  const res = buildAnimalTimeline(
    baseDetalhe({
      animal: {
        ...baseDetalhe().animal,
        id: 'd0038d1e-afc5-4cb7-afc5-3f4d1090e3b4',
        categoria: 'MATRIZ',
        origem_cadastro: 'LEGADO',
        numero_matriz: 965,
        mes_matriz: 5,
        ano_matriz: 2000,
        dia_nascimento: 10,
        mes_nascimento: 12,
        raca_nome: 'ANGUS',
        pasto_nome: 'PASTO FAZ. ESPERANÇA',
        pasto_fazenda: 'FAZENDA ESPERANÇA',
        created_at: '2026-12-14T19:46:00.063621+00:00',
        updated_at: '2026-12-15T22:12:19.653035+00:00',
      },
      partos_como_mae: [
        {
          id: '073732d1-9f17-482d-857a-7e9916114b9f',
          data_parto: '2026-12-15',
          origem: 'NASCIMENTO',
          promoveu_mae: false,
          numero_matriz_atribuido: null,
          operador_nome: 'Paulo Tillmann',
          created_at: '2026-12-15T11:59:16.80797+00:00',
          crias: [{ id: '1ab4a02d-ef07-45ab-8982-ffe364f85cf4', sexo: 'F', categoria: 'BEZERRO_AO_PE', raca_nome: 'ANGUS' }],
        },
      ],
      movimentacoes: [
        {
          id: 'c922b9b8-4a7c-424f-8cd9-fe4d69ff7dd0',
          operacao_id: '83f18199-948c-4f10-9dc8-0cad06c9617f',
          pasto_origem_id: 'p1',
          pasto_origem_nome: 'PASTO NELORES VACAS',
          fazenda_origem: 'FAZENDA BOA VISTA',
          pasto_destino_id: 'p2',
          pasto_destino_nome: 'PASTO FAZ. ESPERANÇA',
          fazenda_destino: 'FAZENDA ESPERANÇA',
          data_movimentacao: '2026-12-15',
          acompanhando_mae_id: null,
          acompanhando_mae_numero_matriz: null,
          operador_nome: 'Paulo Tillmann',
          created_at: '2026-12-15T22:12:19.653035+00:00',
        },
      ],
      vacinacoes: [
        {
          id: '9aada08e-536b-410b-970a-8e3f606f3c35',
          vacina_id: 'v1',
          vacina_nome: 'FEBRE AFTOSE AMARELA',
          vacina_ativo: true,
          data_aplicacao: '2026-12-16',
          status: 'RETIFICADA',
          confirmou_duplicidade_mesmo_dia: false,
          motivo_correcao: 'Estorno oficial',
          corrigido_em: '2026-12-16T15:07:59.783371+00:00',
          corrigido_por_nome: 'Paulo Tillmann',
          substituida_por_id: null,
          operador_nome: 'Paulo Tillmann',
          created_at: '2026-12-16T03:10:33.788363+00:00',
        },
      ],
    })
  )
  assertUniqueAndComplete(res, 'Matriz 965')
  assert.deepEqual(
    res.cronologicos.map((e) => `${e.tipo}:${e.data}`),
    [
      'VACINACAO:16/12/2026',
      'MOVIMENTACAO:15/12/2026',
      'PARTO:15/12/2026',
      'MATRIZ:05/2000',
    ]
  )
  assert.equal(res.cronologicos[3].precisao, 'MES_ANO')
  assert.equal(res.cronologicos[3].sortDay, null)
  assert.deepEqual(
    res.legadosSemAno.map((e) => `${e.tipo}:${e.data}`),
    ['CADASTRO:10/12 (sem ano)']
  )
})

// 2. Matriz 966 real (29/02 sem ano fora da linha cronológica)
run('02. Matriz 966 real: 29/02 separado e promoção causal acima do 1º parto', () => {
  const res = buildAnimalTimeline(
    baseDetalhe({
      animal: {
        ...baseDetalhe().animal,
        id: '46472cdf-6cff-4fb5-893a-6fde3bfa00ee',
        categoria: 'MATRIZ',
        origem_cadastro: 'LEGADO',
        numero_matriz: 966,
        mes_matriz: 12,
        ano_matriz: 2026,
        dia_nascimento: 29,
        mes_nascimento: 2,
        created_at: '2026-12-14T18:59:26.790314+00:00',
        updated_at: '2026-12-14T21:24:04.650976+00:00',
      },
      partos_como_mae: [
        {
          id: '7992068a-443d-4271-96d4-eb020c157518',
          data_parto: '2026-12-14',
          origem: 'NASCIMENTO',
          promoveu_mae: true,
          numero_matriz_atribuido: 966,
          operador_nome: 'Paulo Tillmann',
          created_at: '2026-12-14T21:24:04.650976+00:00',
          crias: [{ id: '7616c0e7-bfc5-4398-9f7c-f8688a53f3e0', sexo: 'F', categoria: 'SOLTEIRO', raca_nome: 'NELORE' }],
        },
      ],
      desmames_das_crias: [
        {
          id: '09ff44db-69f9-4c6f-b1da-e4856dac4a1d',
          cria_id: '7616c0e7-bfc5-4398-9f7c-f8688a53f3e0',
          cria_sexo: 'F',
          cria_categoria: 'SOLTEIRO',
          data_desmame: '2026-12-15',
          operador_nome: 'Paulo Tillmann',
          created_at: '2026-12-15T20:00:28.42616+00:00',
        },
      ],
    })
  )
  assertUniqueAndComplete(res, 'Matriz 966')
  assert.deepEqual(
    res.cronologicos.map((e) => `${e.tipo}:${e.data}`),
    [
      'DESMAME:15/12/2026',
      'MATRIZ:14/12/2026',
      'PARTO:14/12/2026',
    ]
  )
  assert.deepEqual(
    res.legadosSemAno.map((e) => `${e.tipo}:${e.data}`),
    ['CADASTRO:29/02 (sem ano)']
  )
})

// 3. Bezerra #1AB4A02D real (mesma data 15/12/2026: Vacina → Mov → Nasc; 16/12 acima)
run('03. Bezerra #1AB4A02D real: ordem causal na mesma data + vínculo de substituição', () => {
  const res = buildAnimalTimeline(
    baseDetalhe({
      animal: {
        ...baseDetalhe().animal,
        id: '1ab4a02d-ef07-45ab-8982-ffe364f85cf4',
        categoria: 'BEZERRO_AO_PE',
        origem_cadastro: 'NASCIMENTO',
        dia_nascimento: 15,
        mes_nascimento: 12,
        data_nascimento_completa: '2026-12-15',
        nascimento_precisao: 'COMPLETA_PARTO',
        created_at: '2026-12-15T11:59:16.80797+00:00',
      },
      nascimento_proprio: {
        parto_id: '073732d1-9f17-482d-857a-7e9916114b9f',
        mae_id: 'd0038d1e-afc5-4cb7-afc5-3f4d1090e3b4',
        data_parto: '2026-12-15',
        origem: 'NASCIMENTO',
        promoveu_mae: false,
        numero_matriz_atribuido: null,
        operador_nome: 'Paulo Tillmann',
        created_at: '2026-12-15T11:59:16.80797+00:00',
      },
      movimentacoes: [
        {
          id: 'f186412c-2a48-4bfa-9f0f-fa5b01da8130',
          operacao_id: '83f18199-948c-4f10-9dc8-0cad06c9617f',
          pasto_origem_id: 'p1',
          pasto_origem_nome: 'PASTO NELORES VACAS',
          fazenda_origem: 'FAZENDA BOA VISTA',
          pasto_destino_id: 'p2',
          pasto_destino_nome: 'PASTO FAZ. ESPERANÇA',
          fazenda_destino: 'FAZENDA ESPERANÇA',
          data_movimentacao: '2026-12-15',
          acompanhando_mae_id: 'd0038d1e-afc5-4cb7-afc5-3f4d1090e3b4',
          acompanhando_mae_numero_matriz: 965,
          operador_nome: 'Paulo Tillmann',
          created_at: '2026-12-15T22:12:19.653035+00:00',
        },
      ],
      vacinacoes: [
        {
          id: 'd5f27e31-b8f0-4f46-a501-1d5a20fc4fbc',
          vacina_id: 'v1',
          vacina_nome: 'FEBRE AFTOSE AMARELA',
          vacina_ativo: true,
          data_aplicacao: '2026-12-16',
          status: 'RETIFICADA',
          confirmou_duplicidade_mesmo_dia: false,
          motivo_correcao: 'TESTE',
          corrigido_em: '2026-12-16T03:16:34.768915+00:00',
          corrigido_por_nome: 'Paulo Tillmann',
          substituida_por_id: '98850f58-f235-44c5-b1be-a6eb174319e9',
          operador_nome: 'Paulo Tillmann',
          created_at: '2026-12-16T03:11:19.942069+00:00',
        },
        {
          id: '98850f58-f235-44c5-b1be-a6eb174319e9',
          vacina_id: 'v1',
          vacina_nome: 'FEBRE AFTOSE AMARELA',
          vacina_ativo: true,
          data_aplicacao: '2026-12-15',
          status: 'RETIFICADA',
          confirmou_duplicidade_mesmo_dia: false,
          motivo_correcao: 'ESTORNO',
          corrigido_em: '2026-12-16T03:18:47.905056+00:00',
          corrigido_por_nome: 'Paulo Tillmann',
          substituida_por_id: null,
          operador_nome: 'Paulo Tillmann',
          created_at: '2026-12-16T03:16:34.768915+00:00',
        },
      ],
    })
  )
  assertUniqueAndComplete(res, 'Bezerra #1AB4A02D')
  assert.deepEqual(
    res.cronologicos.map((e) => `${e.tipo}:${e.data}`),
    [
      'VACINACAO:16/12/2026',
      'VACINACAO:15/12/2026',
      'MOVIMENTACAO:15/12/2026',
      'CADASTRO:15/12/2026',
    ]
  )
  assert.match(res.cronologicos[0].detalhe, /Substituída por #98850F58/)
  assert.equal(res.legadosSemAno.length, 0)
})

// 4. Cria desmamada #7616C0E7 real
run('04. Cria desmamada #7616C0E7: Desmame 15/12 acima de Nascimento 14/12', () => {
  const res = buildAnimalTimeline(
    baseDetalhe({
      animal: {
        ...baseDetalhe().animal,
        id: '7616c0e7-bfc5-4398-9f7c-f8688a53f3e0',
        origem_cadastro: 'NASCIMENTO',
        dia_nascimento: 14,
        mes_nascimento: 12,
        data_nascimento_completa: '2026-12-14',
        nascimento_precisao: 'COMPLETA_PARTO',
      },
      nascimento_proprio: {
        parto_id: '7992068a-443d-4271-96d4-eb020c157518',
        mae_id: '46472cdf-6cff-4fb5-893a-6fde3bfa00ee',
        data_parto: '2026-12-14',
        origem: 'NASCIMENTO',
        promoveu_mae: true,
        numero_matriz_atribuido: 966,
        operador_nome: 'Paulo Tillmann',
        created_at: '2026-12-14T21:24:04.650976+00:00',
      },
      desmame_proprio: {
        id: '09ff44db-69f9-4c6f-b1da-e4856dac4a1d',
        cria_id: '7616c0e7-bfc5-4398-9f7c-f8688a53f3e0',
        mae_id: '46472cdf-6cff-4fb5-893a-6fde3bfa00ee',
        data_desmame: '2026-12-15',
        operador_nome: 'Paulo Tillmann',
        created_at: '2026-12-15T20:00:28.42616+00:00',
      },
    })
  )
  assertUniqueAndComplete(res, '#7616C0E7')
  assert.deepEqual(
    res.cronologicos.map((e) => `${e.tipo}:${e.data}`),
    ['DESMAME:15/12/2026', 'CADASTRO:14/12/2026']
  )
  assert.equal(res.legadosSemAno.length, 0)
})

// 5. Animal legado sem eventos datados (#90D552FC)
run('05. Animal legado sem eventos datados vai somente para legadosSemAno', () => {
  const res = buildAnimalTimeline(baseDetalhe())
  assertUniqueAndComplete(res, 'Legado simples')
  assert.equal(res.cronologicos.length, 0)
  assert.equal(res.legadosSemAno.length, 1)
  assert.equal(res.legadosSemAno[0].precisao, 'PARCIAL_SEM_ANO')
  assert.equal(res.legadosSemAno[0].data, '10/02 (sem ano)')
})

// 6. Animal legado sem dia nem mês
run('06. Animal legado sem nenhuma data recebe precisão SEM_DATA em legadosSemAno', () => {
  const base = baseDetalhe()
  const res = buildAnimalTimeline(
    baseDetalhe({
      animal: {
        ...base.animal,
        dia_nascimento: null,
        mes_nascimento: null,
        nascimento_precisao: 'DESCONHECIDA_LEGADO',
      },
    })
  )
  assertUniqueAndComplete(res, 'Sem data')
  assert.equal(res.cronologicos.length, 0)
  assert.equal(res.legadosSemAno.length, 1)
  assert.equal(res.legadosSemAno[0].precisao, 'SEM_DATA')
  assert.equal(res.legadosSemAno[0].data, 'Sem data informada')
})

// 7. Matriz legada sem mes_matriz/ano_matriz nunca usa updated_at
run('07. Matriz legada sem competência mês/ano vai para legadosSemAno antes de cadastro', () => {
  const base = baseDetalhe()
  const res = buildAnimalTimeline(
    baseDetalhe({
      animal: {
        ...base.animal,
        categoria: 'MATRIZ',
        numero_matriz: 500,
        mes_matriz: null,
        ano_matriz: null,
        updated_at: '2026-12-18T19:00:00Z',
      },
    })
  )
  assertUniqueAndComplete(res, 'Matriz sem competência')
  assert.equal(res.cronologicos.length, 0)
  assert.deepEqual(
    res.legadosSemAno.map((e) => e.tipo),
    ['MATRIZ', 'CADASTRO']
  )
  assert.equal(res.legadosSemAno[0].data, 'Competência não informada')
})

// 8. Competência MES_ANO no mesmo mês/ano de evento COMPLETA (sem fabricar dia)
run('08. Competência MES_ANO no mesmo mês/ano vem após data COMPLETA sem fabricar dia', () => {
  const base = baseDetalhe()
  const res = buildAnimalTimeline(
    baseDetalhe({
      animal: {
        ...base.animal,
        categoria: 'MATRIZ',
        numero_matriz: 700,
        mes_matriz: 12,
        ano_matriz: 2026,
      },
      movimentacoes: [
        {
          id: 'm1',
          operacao_id: 'op1',
          pasto_origem_id: 'p1',
          pasto_origem_nome: 'A',
          fazenda_origem: 'F1',
          pasto_destino_id: 'p2',
          pasto_destino_nome: 'B',
          fazenda_destino: 'F2',
          data_movimentacao: '2026-12-01',
          acompanhando_mae_id: null,
          acompanhando_mae_numero_matriz: null,
          operador_nome: 'Op',
          created_at: '2026-12-01T10:00:00Z',
        },
      ],
    })
  )
  assertUniqueAndComplete(res, 'MES_ANO vs COMPLETA')
  assert.deepEqual(
    res.cronologicos.map((e) => `${e.tipo}:${e.data}`),
    ['MOVIMENTACAO:01/12/2026', 'MATRIZ:12/2026']
  )
  assert.equal(res.cronologicos[1].sortDay, null)
})

// 9. Múltiplos eventos iguais no mesmo dia: created_at mais recente primeiro + desempate por key
run('09. Desempate determinístico por created_at e key no mesmo dia', () => {
  const base = baseDetalhe()
  const res = buildAnimalTimeline(
    baseDetalhe({
      animal: { ...base.animal, dia_nascimento: null, mes_nascimento: null },
      vacinacoes: [
        {
          id: 'vac-a',
          vacina_id: 'v1',
          vacina_nome: 'AFTOSA',
          vacina_ativo: true,
          data_aplicacao: '2026-12-10',
          status: 'ATIVA',
          confirmou_duplicidade_mesmo_dia: false,
          motivo_correcao: null,
          corrigido_em: null,
          corrigido_por_nome: null,
          substituida_por_id: null,
          operador_nome: 'Op',
          created_at: '2026-12-10T09:00:00Z',
        },
        {
          id: 'vac-b',
          vacina_id: 'v1',
          vacina_nome: 'AFTOSA',
          vacina_ativo: true,
          data_aplicacao: '2026-12-10',
          status: 'ATIVA',
          confirmou_duplicidade_mesmo_dia: true,
          motivo_correcao: null,
          corrigido_em: null,
          corrigido_por_nome: null,
          substituida_por_id: null,
          operador_nome: 'Op',
          created_at: '2026-12-10T11:00:00Z',
        },
        {
          id: 'vac-c',
          vacina_id: 'v1',
          vacina_nome: 'BRUCELOSE',
          vacina_ativo: true,
          data_aplicacao: '2026-12-10',
          status: 'ATIVA',
          confirmou_duplicidade_mesmo_dia: true,
          motivo_correcao: null,
          corrigido_em: null,
          corrigido_por_nome: null,
          substituida_por_id: null,
          operador_nome: 'Op',
          created_at: '2026-12-10T11:00:00Z',
        },
      ],
    })
  )
  assertUniqueAndComplete(res, 'Desempate mesmo dia')
  assert.deepEqual(
    res.cronologicos.map((e) => e.key),
    ['vac-vac-b', 'vac-vac-c', 'vac-vac-a']
  )
})

// 10. Competência antiga (05/2000) com updated_at futuro e múltiplas datas em anos distintos
run('10. Ordenação multi-ano preserva datas originais sem sofrer efeito de updated_at', () => {
  const base = baseDetalhe()
  const res = buildAnimalTimeline(
    baseDetalhe({
      animal: {
        ...base.animal,
        categoria: 'MATRIZ',
        numero_matriz: 10,
        mes_matriz: 5,
        ano_matriz: 2000,
        dia_nascimento: 2,
        mes_nascimento: 3,
        created_at: '2026-12-14T00:00:00Z',
        updated_at: '2026-12-18T23:59:59Z',
      },
      partos_como_mae: [
        {
          id: 'p2020',
          data_parto: '2020-01-15',
          origem: 'NASCIMENTO',
          promoveu_mae: false,
          numero_matriz_atribuido: null,
          operador_nome: 'Op',
          created_at: '2026-12-14T01:00:00Z',
          crias: [],
        },
        {
          id: 'p2025',
          data_parto: '2025-11-30',
          origem: 'NASCIMENTO',
          promoveu_mae: false,
          numero_matriz_atribuido: null,
          operador_nome: 'Op',
          created_at: '2026-12-14T02:00:00Z',
          crias: [],
        },
      ],
      movimentacoes: [
        {
          id: 'm2024',
          operacao_id: 'op2024',
          pasto_origem_id: 'p1',
          pasto_origem_nome: 'A',
          fazenda_origem: 'F1',
          pasto_destino_id: 'p2',
          pasto_destino_nome: 'B',
          fazenda_destino: 'F2',
          data_movimentacao: '2024-06-05',
          acompanhando_mae_id: null,
          acompanhando_mae_numero_matriz: null,
          operador_nome: 'Op',
          created_at: '2026-12-15T00:00:00Z',
        },
      ],
    })
  )
  assertUniqueAndComplete(res, 'Multi-ano')
  assert.deepEqual(
    res.cronologicos.map((e) => e.data),
    ['30/11/2025', '05/06/2024', '15/01/2020', '05/2000']
  )
  assert.deepEqual(
    res.legadosSemAno.map((e) => e.data),
    ['02/03 (sem ano)']
  )
})

let passed = 0
for (const t of tests) {
  t.fn()
  passed += 1
  console.log(`PASS: ${t.name}`)
}
console.log(`\nTIMELINE_UNIT_SUITE: ${passed}/${tests.length} PASS`)
