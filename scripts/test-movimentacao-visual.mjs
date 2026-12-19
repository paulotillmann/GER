import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { performance } from 'node:perf_hooks'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const require = createRequire(import.meta.url)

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
  throw new Error(`Não foi possível resolver módulo TypeScript: ${specifier}`)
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
  const fn = new Function(
    'exports',
    'require',
    'module',
    '__filename',
    '__dirname',
    outputText
  )
  fn(mod.exports, localRequire, mod, filePath, dir)
  return mod.exports
}

const visual = loadTsModule(
  path.join(repoRoot, 'src', 'lib', 'movimentacoes', 'visual.ts')
)
const loader = loadTsModule(
  path.join(repoRoot, 'src', 'lib', 'movimentacoes', 'pastureLoader.ts')
)

const racas = new Map([
  ['r-nelore', { id: 'r-nelore', nome: 'NELORE', ativo: true }],
  ['r-girolando', { id: 'r-girolando', nome: 'GIROLANDO', ativo: true }],
  ['r-angus', { id: 'r-angus', nome: 'ANGUS', ativo: true }],
])

const pastos = [
  {
    id: 'p-bv-01',
    nome: 'PASTO 01',
    fazenda: 'FAZENDA BOA VISTA',
    ativo: true,
  },
  {
    id: 'p-bv-02',
    nome: 'PASTO 02',
    fazenda: 'FAZENDA BOA VISTA',
    ativo: true,
  },
  {
    id: 'p-esp-01',
    nome: 'PASTO 01',
    fazenda: 'FAZENDA ESPERANÇA',
    ativo: true,
  },
  {
    id: 'p-inat',
    nome: 'PASTO INATIVO',
    fazenda: 'FAZENDA BOA VISTA',
    ativo: false,
  },
]

function makeAnimal(overrides) {
  return {
    id: overrides.id,
    categoria: overrides.categoria ?? 'SOLTEIRO',
    numero_matriz: overrides.numero_matriz ?? null,
    sexo: overrides.sexo ?? 'F',
    raca_id: overrides.raca_id ?? 'r-nelore',
    pasto_id: overrides.pasto_id ?? 'p-bv-01',
    mae_id: overrides.mae_id ?? null,
    origem_cadastro: 'LEGADO',
    dia_nascimento: null,
    mes_nascimento: null,
    mes_matriz: null,
    ano_matriz: null,
    chave_idempotencia: null,
    created_at: overrides.created_at ?? '2026-12-15T10:00:00Z',
    updated_at: '2026-12-15T10:00:00Z',
    created_by: null,
    updated_by: null,
  }
}

console.log('=== 1. Testes Funcionais e de Regras de Domínio (Visual SPEC-07) ===')

// Cenário fiel à base operacional (Pasto 01 = 6 animais; Pasto 02 = 3 animais)
const pasto1Animals = [
  makeAnimal({ id: 'b2562738-2c7e-48b2-9e1a-0c1ad5b7279d', categoria: 'MATRIZ', numero_matriz: 800, sexo: 'F', raca_id: 'r-nelore' }),
  makeAnimal({ id: '35a2f999-01d2-4017-9828-1dfeec560b89', categoria: 'MATRIZ', numero_matriz: 802, sexo: 'F', raca_id: 'r-girolando' }),
  makeAnimal({ id: 'ce5da1d2-eb90-49bb-8c5c-24d5d07e69a7', categoria: 'MATRIZ', numero_matriz: 803, sexo: 'F', raca_id: 'r-nelore' }),
  makeAnimal({ id: '1afc8835-34cd-49df-b75b-97e4c7f8d4a8', categoria: 'BEZERRO_AO_PE', sexo: 'F', raca_id: 'r-nelore', mae_id: 'b2562738-2c7e-48b2-9e1a-0c1ad5b7279d' }),
  makeAnimal({ id: 'a9d2ff6d-56a9-4845-b433-93cedf586bd7', categoria: 'BEZERRO_AO_PE', sexo: 'M', raca_id: 'r-girolando', mae_id: '35a2f999-01d2-4017-9828-1dfeec560b89' }),
  makeAnimal({ id: 'd2694baf-2768-44f9-aacd-d7acad8a5617', categoria: 'BEZERRO_AO_PE', sexo: 'F', raca_id: 'r-girolando', mae_id: '35a2f999-01d2-4017-9828-1dfeec560b89' }),
]

const pasto2Animals = [
  makeAnimal({ id: 'e9d32c93-c7e9-4e8e-abff-3bae073579c5', categoria: 'MATRIZ', numero_matriz: 801, sexo: 'F', raca_id: 'r-angus', pasto_id: 'p-bv-02' }),
  makeAnimal({ id: '1800a6ff-367e-43ed-bba9-3434dc8fd489', categoria: 'BEZERRO_AO_PE', sexo: 'M', raca_id: 'r-angus', pasto_id: 'p-bv-02', mae_id: 'e9d32c93-c7e9-4e8e-abff-3bae073579c5' }),
  makeAnimal({ id: '33c270c5-2979-41e3-b1fd-f8b9f3923491', categoria: 'SOLTEIRO', sexo: 'F', raca_id: 'r-nelore', pasto_id: 'p-bv-02', mae_id: 'ce5da1d2-eb90-49bb-8c5c-24d5d07e69a7' }),
]

const externalMotherMap = new Map([
  ['ce5da1d2-eb90-49bb-8c5c-24d5d07e69a7', 803],
])

// Teste A: Agrupamento e contadores com crias e gêmeos
const g1 = visual.buildPastureCardGroups(pasto1Animals, racas)
assert.equal(g1.totalAnimals, 6, 'Pasto 01 deve contar 6 animais (3 matrizes + 3 crias)')
assert.equal(g1.groups.length, 3, 'Pasto 01 deve agrupar em 3 cartões compactos')
assert.deepEqual(
  g1.groups.map((g) => g.operationalId),
  ['800', '802', '803'],
  'Ordenação determinística pelo número da matriz'
)
assert.equal(g1.groups[0].crias.length, 1, 'Matriz 800 deve ter 1 cria agrupada')
assert.equal(g1.groups[0].totalAnimals, 2, 'Cartão da Matriz 800 representa 2 animais')
assert.equal(g1.groups[1].crias.length, 2, 'Matriz 802 deve ter 2 crias (gêmeos) agrupadas')
assert.equal(g1.groups[1].totalAnimals, 3, 'Cartão da Matriz 802 representa 3 animais')
assert.equal(g1.groups[2].crias.length, 0, 'Matriz 803 sem cria')
assert.equal(g1.groups[2].totalAnimals, 1, 'Cartão da Matriz 803 representa 1 animal')
console.log('PASS: Agrupamento de matrizes com 1 cria, gêmeos e sem cria + contagem total exata')

// Teste B: Solteiro com mãe em outro pasto + ordenação
const g2 = visual.buildPastureCardGroups(pasto2Animals, racas, externalMotherMap)
assert.equal(g2.totalAnimals, 3, 'Pasto 02 deve contar 3 animais (Matriz 801 + cria + Solteiro)')
assert.equal(g2.groups.length, 2, 'Pasto 02 deve agrupar em 2 cartões')
assert.equal(g2.groups[0].operationalId, '801')
assert.equal(g2.groups[1].operationalId, '#33C270C5')
assert.equal(g2.groups[1].maeNumero, 803, 'Solteiro deve resolver número da mãe 803')
console.log('PASS: Solteiro com mãe em outro pasto e identificação operacional curta')

// Teste C: Pesquisa independente por número, ID curto, mãe, raça, sexo, categoria e cria agrupada (T03, T25)
const fCalfById = visual.filterPastureCardGroups(g1.groups, '1AFC8835')
assert.equal(fCalfById.items.length, 1, 'Busca pelo ID da cria #1AFC8835 deve localizar a Matriz 800')
assert.equal(fCalfById.items[0].group.operationalId, '800')
assert.deepEqual(fCalfById.items[0].matchedCalfIds, ['1afc8835-34cd-49df-b75b-97e4c7f8d4a8'])
assert.equal(fCalfById.items[0].matchedByCalf, true)
assert.equal(fCalfById.matchedAnimalsCount, 2)

const fTwinMale = visual.filterPastureCardGroups(g1.groups, 'macho')
assert.equal(fTwinMale.items.length, 1, 'Busca por "macho" deve localizar a Matriz 802 que possui bezerro macho agrupado')
assert.equal(fTwinMale.items[0].group.operationalId, '802')
assert.deepEqual(fTwinMale.items[0].matchedCalfIds, ['a9d2ff6d-56a9-4845-b433-93cedf586bd7'])

const fByMotherNumber = visual.filterPastureCardGroups(g2.groups, '803')
assert.equal(fByMotherNumber.items.length, 1, 'Busca pelo número da mãe 803 no Pasto 02 deve encontrar o solteiro #33C270C5')
assert.equal(fByMotherNumber.items[0].group.operationalId, '#33C270C5')

const fByBreed = visual.filterPastureCardGroups(g1.groups, 'girolando')
assert.equal(fByBreed.items.length, 1)
assert.equal(fByBreed.items[0].group.operationalId, '802')
assert.equal(fByBreed.matchedAnimalsCount, 3)

const fByPartialId = visual.filterPastureCardGroups(g2.groups, '270C5')
assert.equal(fByPartialId.items.length, 1)
assert.equal(fByPartialId.items[0].group.operationalId, '#33C270C5')
console.log('PASS: Pesquisa por matriz, ID parcial, número da mãe, raça, sexo e cria agrupada (T03, T25)')

// Teste D: Validações de origem = destino (T12), destino inativo, cria ao pé (T08) e pastos homônimos (T24)
assert.ok(
  visual.validateVisualTransferTarget({
    sourcePasture: pastos[0],
    targetPasture: pastos[0],
  })?.includes('iguais'),
  'Origem e destino iguais deve ser bloqueado (T12)'
)
assert.ok(
  visual.validateVisualTransferTarget({
    sourcePasture: pastos[0],
    targetPasture: pastos[3],
  })?.includes('inativo'),
  'Destino inativo deve ser bloqueado'
)
assert.ok(
  visual.validateVisualTransferTarget({
    sourcePasture: pastos[0],
    targetPasture: pastos[1],
    animalCategoria: 'BEZERRO_AO_PE',
  })?.includes('matriz'),
  'Cria ao pé individual deve ser bloqueada (T08)'
)
assert.equal(
  visual.validateVisualTransferTarget({
    sourcePasture: pastos[0],
    targetPasture: pastos[2],
    animalCategoria: 'MATRIZ',
  }),
  null,
  'Pastos com mesmo nome (PASTO 01) em fazendas diferentes devem ser permitidos via ID interno (T24)'
)
assert.notEqual(
  visual.formatPastureDisplayLabel(pastos[0]),
  visual.formatPastureDisplayLabel(pastos[2]),
  'Rótulos de pastos homônimos em fazendas diferentes não podem ser ambíguos (T24)'
)
console.log('PASS: Bloqueios T08, T12, destino inativo e desambiguação T24')

// Teste E: Classificação de erros de transporte/timeout para reconciliação segura (T13, T32)
assert.equal(loader.isUncertainTransportError({ code: '23514', message: 'violacao regra' }), false)
assert.equal(loader.isUncertainTransportError({ code: '42501', message: 'acesso negado' }), false)
assert.equal(loader.isUncertainTransportError({ code: '23505', message: 'chave duplicada' }), false)
assert.equal(loader.isUncertainTransportError({ message: 'Failed to fetch' }), true)
assert.equal(loader.isUncertainTransportError({ message: 'Tempo limite excedido (timeout)' }), true)
assert.equal(loader.isUncertainTransportError({ status: 504, message: 'Gateway Timeout' }), true)
console.log('PASS: Classificação de erro determinístico vs erro de transporte/timeout (T13, T32)')

// Teste F: Benchmark de desempenho isolado em memória (100, 500, 1.000, 5.000 animais por pasto — T19)
console.log('\n=== 2. Benchmark de Desempenho em Memória (Dados Sintéticos Isolados — T19) ===')

function generateSyntheticPasture(totalAnimals) {
  const rows = []
  const racaIds = ['r-nelore', 'r-girolando', 'r-angus']
  let idx = 0
  let matrixNum = 1000

  // Distribuição realista: ~45% matrizes, ~30% crias ao pé vinculadas às matrizes, ~25% solteiros
  const matrixIds = []
  const targetMatrices = Math.floor(totalAnimals * 0.45)
  const targetCalves = Math.floor(totalAnimals * 0.3)

  for (let i = 0; i < targetMatrices; i++) {
    const id = `00000000-0000-4000-8000-${String(++idx).padStart(12, '0')}`
    matrixIds.push(id)
    rows.push(
      makeAnimal({
        id,
        categoria: 'MATRIZ',
        numero_matriz: matrixNum++,
        sexo: 'F',
        raca_id: racaIds[i % racaIds.length],
      })
    )
  }

  for (let i = 0; i < targetCalves; i++) {
    const id = `00000000-0000-4000-9000-${String(++idx).padStart(12, '0')}`
    const maeId = matrixIds[i % matrixIds.length]
    rows.push(
      makeAnimal({
        id,
        categoria: 'BEZERRO_AO_PE',
        sexo: i % 2 === 0 ? 'F' : 'M',
        raca_id: racaIds[i % racaIds.length],
        mae_id: maeId,
      })
    )
  }

  while (rows.length < totalAnimals) {
    const id = `00000000-0000-4000-a000-${String(++idx).padStart(12, '0')}`
    rows.push(
      makeAnimal({
        id,
        categoria: 'SOLTEIRO',
        sexo: rows.length % 2 === 0 ? 'F' : 'M',
        raca_id: racaIds[rows.length % racaIds.length],
        mae_id: matrixIds[rows.length % matrixIds.length] ?? null,
      })
    )
  }

  return rows
}

const volumes = [100, 500, 1000, 5000]
const benchResults = []

for (const vol of volumes) {
  const dataset = generateSyntheticPasture(vol)

  const t0 = performance.now()
  const grouped = visual.buildPastureCardGroups(dataset, racas)
  const t1 = performance.now()

  const searchMatrix = visual.filterPastureCardGroups(grouped.groups, '1042')
  const t2 = performance.now()

  const searchBreed = visual.filterPastureCardGroups(grouped.groups, 'girolando macho')
  const t3 = performance.now()

  const searchCalfId = visual.filterPastureCardGroups(grouped.groups, '00000000')
  const t4 = performance.now()

  assert.equal(grouped.totalAnimals, vol, `Contador exato para volume ${vol}`)
  assert.ok(searchMatrix.items.length >= 1, `Busca por matriz em volume ${vol}`)
  assert.ok(searchBreed.items.length >= 1, `Busca combinada em volume ${vol}`)
  assert.ok(searchCalfId.items.length >= 1, `Busca ampla em volume ${vol}`)

  const row = {
    volume: vol,
    cards: grouped.groups.length,
    calvesGrouped: grouped.calvesCount,
    groupMs: Number((t1 - t0).toFixed(2)),
    searchExactMs: Number((t2 - t1).toFixed(2)),
    searchMultiMs: Number((t3 - t2).toFixed(2)),
    searchBroadMs: Number((t4 - t3).toFixed(2)),
  }
  benchResults.push(row)
  console.log(
    `Volume ${String(vol).padStart(4)} animais -> ${String(row.cards).padStart(4)} cartões (${row.calvesGrouped} crias agrupadas) | agrupar: ${row.groupMs}ms | busca exata: ${row.searchExactMs}ms | busca composta: ${row.searchMultiMs}ms | busca ampla: ${row.searchBroadMs}ms`
  )
}

console.log('\nTodos os testes unitários e benchmarks concluídos com sucesso!')
