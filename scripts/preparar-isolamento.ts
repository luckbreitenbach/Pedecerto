import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const nomesObrigatorios = [
  'TEST_USER_A_EMAIL',
  'TEST_USER_A_PASSWORD',
  'TEST_USER_B_EMAIL',
  'TEST_USER_B_PASSWORD',
] as const

const nomesAlternativosUrl = ['VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL'] as const
const nomesAlternativosChave = [
  'VITE_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
] as const

const pendencias: string[] = []

for (const nome of nomesObrigatorios) {
  if (!process.env[nome]?.trim()) pendencias.push(nome)
}

if (!nomesAlternativosUrl.some((nome) => process.env[nome]?.trim())) {
  pendencias.push('VITE_SUPABASE_URL ou NEXT_PUBLIC_SUPABASE_URL')
}

if (!nomesAlternativosChave.some((nome) => process.env[nome]?.trim())) {
  pendencias.push(
    'VITE_SUPABASE_ANON_KEY ou NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  )
}

const gitignore = fs.existsSync(path.resolve('.gitignore'))
  ? fs.readFileSync(path.resolve('.gitignore'), 'utf8')
  : ''
const envIgnorado = gitignore
  .split(/\r?\n/)
  .some((linha) => linha.trim() === '.env')
if (!envIgnorado) {
  pendencias.push('.env está fora do .gitignore')
}

if (pendencias.length > 0) {
  console.log('Pendências encontradas:')
  for (const [index, pendencia] of pendencias.entries()) {
    console.log(`${index + 1}. ${pendencia}`)
  }
  process.exit(1)
}

const url =
  process.env.VITE_SUPABASE_URL?.trim() ??
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
const chave =
  process.env.VITE_SUPABASE_ANON_KEY?.trim() ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()

if (!url || !chave) {
  console.log('Pendências encontradas:')
  console.log('1. URL ou chave pública do Supabase')
  process.exit(1)
}

const supabaseA = createClient(url, chave)
const supabaseB = createClient(url, chave)

async function login(
  supabase: ReturnType<typeof createClient>,
  email: string | undefined,
  senha: string | undefined,
): Promise<{ ok: boolean; usuarioId?: string }> {
  if (!email || !senha) return { ok: false }
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
  })
  if (error || !data.user) return { ok: false }
  return { ok: true, usuarioId: data.user.id }
}

async function main() {
  const loginA = await login(
    supabaseA,
    process.env.TEST_USER_A_EMAIL,
    process.env.TEST_USER_A_PASSWORD,
  )
  console.log(`Usuário A - login ${loginA.ok ? 'OK' : 'falhou'}`)

  const loginB = await login(
    supabaseB,
    process.env.TEST_USER_B_EMAIL,
    process.env.TEST_USER_B_PASSWORD,
  )
  console.log(`Usuário B - login ${loginB.ok ? 'OK' : 'falhou'}`)

  if (!loginA.ok) pendencias.push('login do usuário A')
  if (!loginB.ok) pendencias.push('login do usuário B')

  if (loginA.ok && loginA.usuarioId) {
    const { data, error } = await supabaseA
      .from('padarias')
      .select('id')
      .eq('slug', 'piloto')
      .eq('owner_id', loginA.usuarioId)
      .maybeSingle()

    if (!error && data) {
      console.log('Padaria piloto pertence ao usuário A - OK')
    } else {
      console.log('Padaria piloto pertence ao usuário A - falta ou está incorreta')
      pendencias.push('padaria piloto vinculada ao usuário A')
    }
  }

  if (loginB.ok && loginB.usuarioId) {
    const { data, error } = await supabaseB
      .from('padarias')
      .select('id')
      .eq('slug', 'teste-isolamento')
      .eq('owner_id', loginB.usuarioId)
      .maybeSingle()

    if (!error && data) {
      console.log('Padaria teste-isolamento pertence ao usuário B - OK')
    } else {
      console.log(
        'Padaria teste-isolamento pertence ao usuário B - falta ou está incorreta',
      )
      pendencias.push(
        'padaria teste-isolamento vinculada ao usuário B',
      )
    }
  }

  await supabaseA.auth.signOut()
  await supabaseB.auth.signOut()

  if (pendencias.length === 0) {
    console.log('PRONTO PARA EXECUTAR')
  } else {
    console.log('Pendências encontradas:')
    for (const [index, pendencia] of [...new Set(pendencias)].entries()) {
      console.log(`${index + 1}. ${pendencia}`)
    }
  }
}

main().catch(() => {
  console.log('Pendências encontradas:')
  console.log('1. não foi possível concluir a pré-checagem')
})
