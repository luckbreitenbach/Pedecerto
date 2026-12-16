import { useEffect, useMemo, useRef, useState } from 'react'
import type { Categoria } from '../../lib/database.types'
import {
  calcular,
  type ProdutoCalculo,
  type RegraConsumo as RegraCalculo,
  type ResultadoCalculo,
} from '../../lib/calculo'
import {
  construirLinhasUpsertEvento,
  duplicarRegrasEvento,
  filtrosExclusaoEvento,
  normalizarNomeEvento,
  podeExcluirEventos,
} from '../../lib/eventosRegras'
import { parseDecimalPtBr } from '../../lib/produtos'
import { rotularTipoEvento, rotulosCategoria } from '../../lib/rotulos'
import { getSupabaseClient } from '../../lib/supabase'

type Props = { padariaId: string }

type Regra = {
  id: string
  padaria_id: string
  tipo_evento: string
  rotulo: string | null
  categoria: Categoria
  fator_adulto_sem_refeicao: number
  fator_adulto_com_refeicao: number
}

type ValoresCampo = { sem: string; com: string }
type Draft = Record<Categoria, ValoresCampo>

const categorias: Categoria[] = ['salgado', 'doce', 'bolo', 'bebida']

const limites: Record<Categoria, { minimo: number; maximo: number }> = {
  salgado: { minimo: 6, maximo: 25 },
  doce: { minimo: 2, maximo: 8 },
  bolo: { minimo: 0.5, maximo: 1.5 },
  bebida: { minimo: 1, maximo: 3 },
}

const padroes: Draft = {
  salgado: { sem: '18', com: '12' },
  doce: { sem: '6', com: '4' },
  bolo: { sem: '1', com: '1' },
  bebida: { sem: '2', com: '1,5' },
}

function draftDaRegra(regras: Regra[], tipoEvento: string): Draft {
  const draft = { ...padroes }
  for (const categoria of categorias) {
    const regra = regras.find(
      (item) => item.tipo_evento === tipoEvento && item.categoria === categoria,
    )
    if (regra) {
      draft[categoria] = {
        sem: String(regra.fator_adulto_sem_refeicao).replace('.', ','),
        com: String(regra.fator_adulto_com_refeicao).replace('.', ','),
      }
    }
  }
  return draft
}

function draftDaRegras(regras: Array<{ categoria: Categoria; tipo_evento: string; fator_adulto_sem_refeicao: number; fator_adulto_com_refeicao: number }>, tipoEvento: string): Draft {
  const draft = JSON.parse(JSON.stringify(padroes)) as Draft
  for (const categoria of categorias) {
    const regra = regras.find(
      (item) => item.tipo_evento === tipoEvento && item.categoria === categoria,
    )
    if (regra) {
      draft[categoria] = {
        sem: String(regra.fator_adulto_sem_refeicao).replace('.', ','),
        com: String(regra.fator_adulto_com_refeicao).replace('.', ','),
      }
    }
  }
  return draft
}

function formatoNumero(valor: number): string {
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}

function equivalente(categoria: Categoria, texto: string): string | null {
  const valor = parseDecimalPtBr(texto)
  if (valor === null) return null
  if (categoria === 'salgado' || categoria === 'doce') {
    const centos = Math.round((valor * 17) / 100)
    return `${formatoNumero(valor)} por adulto, aprox. ${formatarCento(centos)} para 17 adultos`
  }
  if (categoria === 'bolo') {
    const fatias = valor * 17
    return `${formatoNumero(valor)} fatia${valor === 1 ? '' : 's'} por adulto, aprox. ${formatoNumero(fatias)} fatias para 17 adultos`
  }
  const litros = valor * 0.5
  return `${formatoNumero(valor)} copos = ${formatoNumero(litros)} L`
}

function formatarCento(centos: number): string {
  if (centos === 1) return '1 cento'
  return `${centos} centos`
}

export function RegrasPage({ padariaId }: Props) {
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>('carregando')
  const [regras, setRegras] = useState<Regra[]>([])
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [iniciais, setIniciais] = useState<Record<string, Draft>>({})
  const [eventoSelecionado, setEventoSelecionado] = useState('')
  const [criando, setCriando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [erroOperacao, setErroOperacao] = useState('')
  const [produtos, setProdutos] = useState<ProdutoCalculo[]>([])
  const [nomeEvento, setNomeEvento] = useState('')
  const [origemEvento, setOrigemEvento] = useState('')
  const [erroNomeEvento, setErroNomeEvento] = useState('')
  const [dialogo, setDialogo] = useState<'duplicar' | 'excluir' | null>(null)
  const [nomeDuplicado, setNomeDuplicado] = useState('')
  const [adultosPreview, setAdultosPreview] = useState('20')
  const [criancasPreview, setCriancasPreview] = useState('0')
  const [duracaoPreview, setDuracaoPreview] = useState('3')
  const [refeicaoPreview, setRefeicaoPreview] = useState(false)
  const [resultadoPreview, setResultadoPreview] = useState<ResultadoCalculo>({
    itens: [],
    total: 0,
  })
  const draftsRef = useRef(drafts)
  const iniciaisRef = useRef(iniciais)

  useEffect(() => {
    draftsRef.current = drafts
  }, [drafts])
  useEffect(() => {
    iniciaisRef.current = iniciais
  }, [iniciais])

  async function carregar() {
    setEstado('carregando')
    setMensagem('')
    setErroOperacao('')
    try {
      const supabase = getSupabaseClient()
      const [resultadoRegras, resultadoProdutos] = await Promise.all([
        supabase
          .from('regras_consumo')
          .select('id, padaria_id, tipo_evento, rotulo, categoria, fator_adulto_sem_refeicao, fator_adulto_com_refeicao')
          .eq('padaria_id', padariaId)
          .order('tipo_evento')
          .order('categoria'),
        supabase
          .from('produtos')
          .select('id, nome, categoria, rendimento, passo, preco, ativo')
          .eq('padaria_id', padariaId)
          .eq('ativo', true)
          .order('categoria')
          .order('nome'),
      ])
      if (resultadoRegras.error || resultadoProdutos.error) throw new Error('Falha ao carregar')
      const carregadas = (resultadoRegras.data ?? []) as Regra[]
      setProdutos((resultadoProdutos.data ?? []) as ProdutoCalculo[])
      const eventos = [...new Set(carregadas.map((regra) => regra.tipo_evento))]
      const draftsCarregados: Record<string, Draft> = {}
      for (const evento of eventos) draftsCarregados[evento] = draftDaRegra(carregadas, evento)
      setRegras(carregadas)
      setDrafts(draftsCarregados)
      setIniciais(draftsCarregados)
      setEventoSelecionado(eventos[0] ?? '')
      setCriando(false)
      setEstado('pronto')
    } catch {
      setEstado('erro')
    }
  }

  useEffect(() => {
    void carregar()
  }, [padariaId])

  const eventos = useMemo(
    () => [...new Set(regras.map((regra) => regra.tipo_evento))],
    [regras],
  )
  function rotuloDoEvento(tipoEvento: string): string {
    const regra = regras.find((item) => item.tipo_evento === tipoEvento)
    return rotularTipoEvento(tipoEvento, regra?.rotulo)
  }
  const eventoAtual = eventoSelecionado
  const sujoPorEvento = useMemo(() => {
    const resultado: Record<string, boolean> = {}
    for (const evento of new Set([...eventos, ...Object.keys(drafts)])) {
      resultado[evento] =
        JSON.stringify(drafts[evento] ?? {}) !== JSON.stringify(iniciais[evento] ?? {})
    }
    return resultado
  }, [drafts, iniciais, eventos])
  const temAlteracoes = Object.values(sujoPorEvento).some(Boolean)

  useEffect(() => {
    function avisar(event: BeforeUnloadEvent) {
      if (!temAlteracoes) return
      event.preventDefault()
    }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [temAlteracoes])

  useEffect(() => {
    function confirmarSaida(event: MouseEvent) {
      if (!temAlteracoes) return
      const alvo = event.target as HTMLElement
      const link = alvo.closest('a[href]')
      const botao = alvo.closest('button')
      const vaiSair = link
        ? !link.getAttribute('href')?.includes('/admin/regras')
        : Boolean(botao && botao.textContent?.toLowerCase().includes('sair'))
      if (!vaiSair) return
      if (!window.confirm('Existem alterações não salvas. Deseja sair mesmo assim?')) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    document.addEventListener('click', confirmarSaida, true)
    return () => document.removeEventListener('click', confirmarSaida, true)
  }, [temAlteracoes])

  function atualizar(categoria: Categoria, campo: 'sem' | 'com', valor: string) {
    if (!eventoAtual) return
    setDrafts((atuais) => ({
      ...atuais,
      [eventoAtual]: {
        ...atuais[eventoAtual],
        [categoria]: { ...atuais[eventoAtual][categoria], [campo]: valor },
      },
    }))
  }

  function validarDraft(draft: Draft): Record<string, string> {
    const erros: Record<string, string> = {}
    for (const categoria of categorias) {
      for (const campo of ['sem', 'com'] as const) {
        const chave = `${categoria}-${campo}`
        const texto = draft[categoria][campo]
        const valor = parseDecimalPtBr(texto)
        if (valor === null) {
          erros[chave] = 'Informe um número válido.'
        } else if (valor > 200) {
          erros[chave] = 'Use um valor entre 0 e 200.'
        }
      }
    }
    return erros
  }

  function avisosDraft(draft: Draft): Record<string, string> {
    const avisos: Record<string, string> = {}
    for (const categoria of categorias) {
      const sem = parseDecimalPtBr(draft[categoria].sem)
      const com = parseDecimalPtBr(draft[categoria].com)
      for (const campo of ['sem', 'com'] as const) {
        const valor = campo === 'sem' ? sem : com
        if (valor !== null && (valor < limites[categoria].minimo || valor > limites[categoria].maximo)) {
          avisos[`${categoria}-${campo}`] =
            `Tem certeza? O intervalo comum é de ${formatoNumero(limites[categoria].minimo)} a ${formatoNumero(limites[categoria].maximo)}.`
        }
      }
      if (sem !== null && com !== null && com > sem) {
        avisos[`${categoria}-com`] =
          'Tem certeza? Com refeição o fator normalmente é menor que sem refeição.'
      }
    }
    return avisos
  }

  const draftAtual = eventoAtual ? drafts[eventoAtual] : undefined
  const errosAtual = draftAtual ? validarDraft(draftAtual) : {}
  const avisosAtual = draftAtual ? avisosDraft(draftAtual) : {}

  useEffect(() => {
    if (!draftAtual) {
      setResultadoPreview({ itens: [], total: 0 })
      return
    }
    const timer = window.setTimeout(() => {
      const regrasPreview: RegraCalculo[] = categorias.map((categoria) => {
        const sem = parseDecimalPtBr(draftAtual[categoria].sem)
        const com = parseDecimalPtBr(draftAtual[categoria].com)
        return {
          categoria,
          fator_adulto_sem_refeicao: sem ?? 0,
          fator_adulto_com_refeicao: com ?? 0,
        }
      })
      const adultos = parseDecimalPtBr(adultosPreview) ?? 0
      const criancas = parseDecimalPtBr(criancasPreview) ?? 0
      const duracao = parseDecimalPtBr(duracaoPreview) ?? 0
      setResultadoPreview(
        calcular(
          {
            adultos,
            criancas,
            comRefeicao: refeicaoPreview,
            duracaoHoras: duracao,
          },
          regrasPreview,
          produtos,
        ),
      )
    }, 150)
    return () => window.clearTimeout(timer)
  }, [draftAtual, adultosPreview, criancasPreview, duracaoPreview, refeicaoPreview, produtos])

  function descartar() {
    if (!eventoAtual || !iniciais[eventoAtual]) return
    setDrafts((atuais) => ({ ...atuais, [eventoAtual]: JSON.parse(JSON.stringify(iniciais[eventoAtual])) }))
    setMensagem('Alterações descartadas.')
  }

  async function salvar() {
    if (!eventoAtual || !draftAtual || enviando) return
    setMensagem('')
    setErroOperacao('')
    const erros = validarDraft(draftAtual)
    if (Object.keys(erros).length > 0) {
      setErroOperacao('Confira os valores destacados antes de salvar.')
      return
    }
    setEnviando(true)
    try {
      const linhas = construirLinhasUpsertEvento(
        padariaId,
        eventoAtual,
        rotuloDoEvento(eventoAtual),
        categorias.map((categoria) => ({
          categoria,
          fator_adulto_sem_refeicao: parseDecimalPtBr(draftAtual[categoria].sem)!,
          fator_adulto_com_refeicao: parseDecimalPtBr(draftAtual[categoria].com)!,
        })),
      )
      const { error } = await getSupabaseClient()
        .from('regras_consumo')
        .upsert(linhas, { onConflict: 'padaria_id,tipo_evento,categoria' })
      if (error) throw error

      setIniciais((atuais) => ({
        ...atuais,
        [eventoAtual]: JSON.parse(JSON.stringify(draftAtual)),
      }))
      setRegras((atuais) => {
        const restantes = atuais.filter((regra) => regra.tipo_evento !== eventoAtual)
        return [
          ...restantes,
          ...linhas.map((linha) => ({
            id: '',
            ...linha,
          })),
        ]
      })
      setMensagem('Regras salvas com sucesso.')
    } catch {
      setErroOperacao('Não foi possível salvar as regras. Tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  function abrirCriacao() {
    setNomeEvento('')
    setErroNomeEvento('')
    setOrigemEvento(eventos[0] ?? '')
    setCriando(true)
  }

  async function criarEvento() {
    const nome = nomeEvento.trim()
    if (nome.length < 2 || nome.length > 60) {
      setErroNomeEvento('O nome do evento deve ter entre 2 e 60 caracteres.')
      return
    }
    const tipo = normalizarNomeEvento(nome)
    if (eventos.includes(tipo)) {
      setErroNomeEvento('Já existe um evento com este nome.')
      return
    }

    const origem = origemEvento
      ? duplicarRegrasEvento(
          eventos.flatMap((evento) =>
            evento === origemEvento
              ? categorias.map((categoria) => {
                  const regra = regras.find(
                    (item) => item.tipo_evento === evento && item.categoria === categoria,
                  )
                  return {
                    categoria,
                    fator_adulto_sem_refeicao: regra?.fator_adulto_sem_refeicao ?? 0,
                    fator_adulto_com_refeicao: regra?.fator_adulto_com_refeicao ?? 0,
                  }
                })
              : [],
          ),
          tipo,
          nome,
        )
      : categorias.map((categoria) => ({
          categoria,
          tipo_evento: tipo,
          rotulo: nome,
          fator_adulto_sem_refeicao: padroes[categoria].sem === '' ? 0 : parseDecimalPtBr(padroes[categoria].sem) ?? 0,
          fator_adulto_com_refeicao: padroes[categoria].com === '' ? 0 : parseDecimalPtBr(padroes[categoria].com) ?? 0,
        }))

    setEnviando(true)
    setErroOperacao('')
    try {
      const linhas = origem.map((linha) => ({
        padaria_id: padariaId,
        tipo_evento: tipo,
        rotulo: nome,
        categoria: linha.categoria,
        fator_adulto_sem_refeicao: linha.fator_adulto_sem_refeicao,
        fator_adulto_com_refeicao: linha.fator_adulto_com_refeicao,
      }))
      const { error } = await getSupabaseClient()
        .from('regras_consumo')
        .upsert(linhas, { onConflict: 'padaria_id,tipo_evento,categoria' })
      if (error) throw error

      const novasRegras = linhas.map((linha) => ({ id: '', ...linha }))
      setRegras((atuais) => [...atuais, ...novasRegras])
      setDrafts((atuais) => ({ ...atuais, [tipo]: draftDaRegras(novasRegras, tipo) }))
      setIniciais((atuais) => ({ ...atuais, [tipo]: draftDaRegras(novasRegras, tipo) }))
      setEventoSelecionado(tipo)
      setCriando(false)
      setMensagem('Evento criado.')
    } catch {
      setErroOperacao('Não foi possível criar o evento.')
    } finally {
      setEnviando(false)
    }
  }

  function abrirDuplicacao() {
    setNomeDuplicado(`${rotuloDoEvento(eventoAtual)} 2`)
    setErroNomeEvento('')
    setDialogo('duplicar')
  }

  async function duplicarEvento() {
    if (!eventoAtual || !draftAtual) return
    const nome = nomeDuplicado.trim()
    if (nome.length < 2 || nome.length > 60) {
      setErroNomeEvento('O nome do evento deve ter entre 2 e 60 caracteres.')
      return
    }
    const tipo = normalizarNomeEvento(nome)
    if (eventos.includes(tipo)) {
      setErroNomeEvento('Já existe um evento com este nome.')
      return
    }
    setEnviando(true)
    setErroOperacao('')
    try {
      const linhas = categorias.map((categoria) => ({
        padaria_id: padariaId,
        tipo_evento: tipo,
        rotulo: nome,
        categoria,
        fator_adulto_sem_refeicao: parseDecimalPtBr(draftAtual[categoria].sem) ?? 0,
        fator_adulto_com_refeicao: parseDecimalPtBr(draftAtual[categoria].com) ?? 0,
      }))
      const { error } = await getSupabaseClient()
        .from('regras_consumo')
        .upsert(linhas, { onConflict: 'padaria_id,tipo_evento,categoria' })
      if (error) throw error

      const novasRegras = linhas.map((linha) => ({ id: '', ...linha }))
      setRegras((atuais) => [...atuais, ...novasRegras])
      setDrafts((atuais) => ({ ...atuais, [tipo]: draftDaRegras(novasRegras, tipo) }))
      setIniciais((atuais) => ({ ...atuais, [tipo]: draftDaRegras(novasRegras, tipo) }))
      setEventoSelecionado(tipo)
      setDialogo(null)
      setMensagem('Evento duplicado.')
    } catch {
      setErroOperacao('Não foi possível duplicar o evento.')
    } finally {
      setEnviando(false)
    }
  }

  async function excluirEvento() {
    if (!eventoAtual) return
    if (!podeExcluirEventos(eventos.length)) {
      setErroOperacao('A padaria precisa ter pelo menos um evento.')
      setDialogo(null)
      return
    }
    setEnviando(true)
    setErroOperacao('')
    try {
      const filtros = filtrosExclusaoEvento(padariaId, eventoAtual)
      const { error } = await getSupabaseClient()
        .from('regras_consumo')
        .delete()
        .eq('padaria_id', filtros.padaria_id)
        .eq('tipo_evento', filtros.tipo_evento)
      if (error) throw error

      const restantes = eventos.filter((evento) => evento !== eventoAtual)
      setRegras((atuais) => atuais.filter((regra) => regra.tipo_evento !== eventoAtual))
      setDrafts((atuais) => {
        const novo = { ...atuais }
        delete novo[eventoAtual]
        return novo
      })
      setIniciais((atuais) => {
        const novo = { ...atuais }
        delete novo[eventoAtual]
        return novo
      })
      setEventoSelecionado(restantes[0] ?? '')
      setDialogo(null)
      setMensagem('Evento excluído.')
    } catch {
      setErroOperacao('Não foi possível excluir o evento.')
    } finally {
      setEnviando(false)
    }
  }

  if (estado === 'carregando') {
    return (
      <section aria-busy="true" aria-label="Carregando regras">
        <h1 className="text-3xl font-bold">Regras de consumo</h1>
        <div className="mt-6 h-14 animate-pulse rounded-xl bg-slate-800" />
        <div className="mt-4 h-96 animate-pulse rounded-2xl bg-slate-800" />
      </section>
    )
  }

  if (estado === 'erro') {
    return (
      <section role="alert">
        <h1 className="text-3xl font-bold">Regras de consumo</h1>
        <p className="mt-5 text-slate-300">Não foi possível carregar as regras.</p>
        <button
          type="button"
          onClick={() => void carregar()}
          className="mt-5 min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
        >
          Tentar novamente
        </button>
      </section>
    )
  }

  if (eventos.length === 0 && !criando) {
    return (
      <section>
        <h1 className="text-3xl font-bold">Regras de consumo</h1>
        <div className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-5 sm:p-6">
          <h2 className="text-xl font-bold">Esta padaria ainda não tem regras</h2>
          <p className="mt-2 text-slate-300">Crie as regras do primeiro tipo de evento.</p>
          <button
            type="button"
            onClick={abrirCriacao}
            className="mt-5 min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
          >
            Criar primeiro evento
          </button>
        </div>
      </section>
    )
  }

  return (
    <section>
      <h1 className="text-3xl font-bold">Regras de consumo</h1>
      <p className="mt-2 text-slate-300">Defina quanto consumir por adulto em cada tipo de evento.</p>

      {erroOperacao && (
        <p role="alert" className="mt-5 rounded-lg border border-red-500/50 bg-red-950/40 p-3 text-red-100">
          {erroOperacao}
        </p>
      )}
      <p role="status" aria-live="polite" className="mt-4 min-h-6 text-sm text-emerald-200">
        {mensagem}
      </p>

      {criando ? (
        <div className="mt-4 rounded-2xl border border-slate-700 bg-[#1E293B] p-5">
          <label className="flex flex-col gap-2 font-semibold">
            Nome do evento
            <input
              value={nomeEvento}
              onChange={(event) => {
                setNomeEvento(event.target.value)
                setErroNomeEvento('')
              }}
              minLength={2}
              maxLength={60}
              className="min-h-12 rounded-lg border border-slate-600 bg-slate-950 px-3"
              aria-invalid={Boolean(erroNomeEvento)}
            />
            {erroNomeEvento && (
              <span role="alert" className="text-sm text-red-300">{erroNomeEvento}</span>
            )}
          </label>
          <label className="mt-4 flex flex-col gap-2 font-semibold">
            Começar a partir de
            <select
              value={origemEvento}
              onChange={(event) => setOrigemEvento(event.target.value)}
              className="min-h-12 rounded-lg border border-slate-600 bg-slate-950 px-3"
            >
              <option value="">Valores padrão neutros</option>
              {eventos.map((evento) => (
                <option key={evento} value={evento}>{rotuloDoEvento(evento)}</option>
              ))}
            </select>
          </label>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={criarEvento}
              className="min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950"
            >
              Criar evento
            </button>
            <button
              type="button"
              onClick={() => setCriando(false)}
              className="min-h-12 rounded-lg border border-slate-500 px-4 font-semibold"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
            <div className="flex gap-2" role="tablist" aria-label="Tipos de evento">
              {eventos.map((evento) => (
                <button
                  key={evento}
                  type="button"
                  role="tab"
                  aria-selected={evento === eventoAtual}
                  onClick={() => setEventoSelecionado(evento)}
                  className={`min-h-11 shrink-0 rounded-lg px-4 font-semibold ${
                    evento === eventoAtual
                      ? 'bg-[#38BDF8] text-slate-950'
                      : 'border border-slate-600 bg-[#1E293B] text-slate-200'
                  }`}
                >
                  {rotuloDoEvento(evento)}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={abrirCriacao}
              className="min-h-11 shrink-0 rounded-lg border border-[#38BDF8] px-4 font-semibold text-[#38BDF8]"
            >
              + Novo evento
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={abrirDuplicacao}
              className="min-h-11 rounded-lg border border-slate-500 px-4 font-semibold"
            >
              Duplicar evento
            </button>
            <button
              type="button"
              onClick={() => setDialogo('excluir')}
              disabled={eventos.length <= 1 || enviando}
              className="min-h-11 rounded-lg border border-red-400 px-4 font-semibold text-red-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Excluir evento
            </button>
          </div>

          {draftAtual && (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void salvar()
              }}
              noValidate
              className="mt-4"
            >
              {temAlteracoes && (
                <p role="status" className="mb-3 rounded-lg border border-amber-500/50 bg-amber-950/30 px-3 py-2 text-sm font-semibold text-amber-100">
                  Alterações não salvas
                </p>
              )}

              <div className="hidden overflow-hidden rounded-2xl border border-slate-700 md:block">
                <table className="w-full table-fixed border-collapse text-left">
                  <thead className="bg-[#1E293B]">
                    <tr>
                      <th className="w-[26%] px-4 py-3">Categoria</th>
                      <th className="px-4 py-3">Por adulto, sem refeição</th>
                      <th className="px-4 py-3">Por adulto, com refeição</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categorias.map((categoria) => (
                      <LinhaCategoria
                        key={categoria}
                        categoria={categoria}
                        valores={draftAtual[categoria]}
                        erros={errosAtual}
                        avisos={avisosAtual}
                        atualizar={atualizar}
                        mobile={false}
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 md:hidden">
                {categorias.map((categoria) => (
                  <LinhaCategoria
                    key={categoria}
                    categoria={categoria}
                    valores={draftAtual[categoria]}
                    erros={errosAtual}
                    avisos={avisosAtual}
                    atualizar={atualizar}
                    mobile
                  />
                ))}
              </div>

              <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                {sujoPorEvento[eventoAtual] && (
                  <button
                    type="button"
                    onClick={descartar}
                    className="min-h-12 rounded-lg border border-slate-500 px-5 font-semibold"
                  >
                    Descartar alterações
                  </button>
                )}
                <button
                  type="submit"
                  disabled={enviando}
                  className="min-h-12 rounded-lg bg-[#38BDF8] px-5 font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {enviando ? 'Salvando...' : 'Salvar alterações'}
                </button>
              </div>

              <aside className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-4 sm:p-5" aria-label="Prévia do orçamento">
                <h2 className="text-xl font-bold">Como fica para o seu cliente</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="flex flex-col gap-2 text-sm font-semibold">
                    Adultos
                    <input
                      inputMode="decimal"
                      value={adultosPreview}
                      onChange={(event) => setAdultosPreview(event.target.value)}
                      className="min-h-12 rounded-lg border border-slate-600 bg-slate-950 px-3"
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm font-semibold">
                    Crianças
                    <input
                      inputMode="decimal"
                      value={criancasPreview}
                      onChange={(event) => setCriancasPreview(event.target.value)}
                      className="min-h-12 rounded-lg border border-slate-600 bg-slate-950 px-3"
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm font-semibold">
                    Duração em horas
                    <input
                      inputMode="decimal"
                      value={duracaoPreview}
                      onChange={(event) => setDuracaoPreview(event.target.value)}
                      className="min-h-12 rounded-lg border border-slate-600 bg-slate-950 px-3"
                    />
                  </label>
                  <label className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-600 px-3 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={refeicaoPreview}
                      onChange={(event) => setRefeicaoPreview(event.target.checked)}
                      className="h-5 w-5"
                    />
                    Com refeição
                  </label>
                </div>

                {resultadoPreview.itens.length === 0 ? (
                  <p className="mt-5 text-slate-300">A prévia não encontrou itens para estes dados.</p>
                ) : (
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="text-sm text-slate-300">
                        <tr>
                          <th className="py-2">Item</th>
                          <th className="py-2">Quantidade</th>
                          <th className="py-2 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resultadoPreview.itens.map((item) => (
                          <tr key={item.produto.id} className="border-t border-slate-700">
                            <td className="py-3 pr-3">{item.produto.nome}</td>
                            <td className="py-3 pr-3">{formatoNumero(item.quantidade)}</td>
                            <td className="py-3 text-right">R$ {item.subtotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="mt-4 flex flex-col gap-2 border-t border-slate-700 pt-4 sm:flex-row sm:justify-between">
                  <p className="font-semibold">
                    Total geral: R$ {resultadoPreview.total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <p className="text-slate-300">
                    {formatoNumero((parseDecimalPtBr(adultosPreview) ?? 0) + (parseDecimalPtBr(criancasPreview) ?? 0) * 0.6)} pessoas equivalentes
                  </p>
                </div>

                {Object.keys(avisosAtual).length > 0 && (
                  <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-950/20 p-3 text-sm text-amber-200">
                    {Object.values(avisosAtual).map((aviso) => (
                      <p key={aviso}>{aviso}</p>
                    ))}
                  </div>
                )}
              </aside>
            </form>
          )}
          {dialogo && (
            <DialogoEvento
              tipo={dialogo}
              nome={nomeDuplicado}
              erroNome={erroNomeEvento}
              enviando={enviando}
              nomeEvento={rotuloDoEvento(eventoAtual)}
              ultimoEvento={eventos.length <= 1}
              onNomeChange={(valor) => {
                setNomeDuplicado(valor)
                setErroNomeEvento('')
              }}
              onCancelar={() => setDialogo(null)}
              onConfirmar={() => {
                if (dialogo === 'duplicar') void duplicarEvento()
                else void excluirEvento()
              }}
            />
          )}
        </>
      )}
    </section>
  )
}

function DialogoEvento({
  tipo,
  nome,
  erroNome,
  enviando,
  nomeEvento,
  ultimoEvento,
  onNomeChange,
  onCancelar,
  onConfirmar,
}: {
  tipo: 'duplicar' | 'excluir'
  nome: string
  erroNome: string
  enviando: boolean
  nomeEvento: string
  ultimoEvento: boolean
  onNomeChange: (valor: string) => void
  onCancelar: () => void
  onConfirmar: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const primeiroRef = useRef<HTMLInputElement | HTMLButtonElement>(null)

  useEffect(() => {
    primeiroRef.current?.focus()
    const elementoAnterior = document.activeElement as HTMLElement | null
    function tratarTecla(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancelar()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focaveis = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      )
      if (focaveis.length === 0) return
      const primeiro = focaveis[0]
      const ultimo = focaveis[focaveis.length - 1]
      if (event.shiftKey && document.activeElement === primeiro) {
        event.preventDefault()
        ultimo.focus()
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault()
        primeiro.focus()
      }
    }
    document.addEventListener('keydown', tratarTecla)
    return () => {
      document.removeEventListener('keydown', tratarTecla)
      elementoAnterior?.focus()
    }
  }, [onCancelar])

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-slate-950/80 p-0 sm:items-center sm:justify-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-evento"
        className="w-full rounded-t-2xl border border-slate-700 bg-[#1E293B] p-5 sm:max-w-md sm:rounded-2xl"
      >
        <h2 id="titulo-evento" className="text-xl font-bold">
          {tipo === 'duplicar' ? 'Duplicar evento' : 'Excluir evento'}
        </h2>
        {tipo === 'duplicar' ? (
          <label className="mt-4 flex flex-col gap-2 font-semibold">
            Novo nome do evento
            <input
              ref={primeiroRef as React.RefObject<HTMLInputElement>}
              value={nome}
              onChange={(event) => onNomeChange(event.target.value)}
              minLength={2}
              maxLength={60}
              className="min-h-12 rounded-lg border border-slate-600 bg-slate-950 px-3"
              aria-invalid={Boolean(erroNome)}
            />
            {erroNome && <span role="alert" className="text-sm text-red-300">{erroNome}</span>}
          </label>
        ) : (
          <p className="mt-3 text-slate-300">
            {ultimoEvento
              ? 'A padaria precisa ter pelo menos um evento.'
              : `Excluir “${nomeEvento}”? Todas as quatro regras deste evento serão removidas.`}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={tipo === 'excluir' ? primeiroRef as React.RefObject<HTMLButtonElement> : undefined}
            type="button"
            onClick={onCancelar}
            className="min-h-12 rounded-lg border border-slate-500 px-4 font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            disabled={enviando || (tipo === 'excluir' && ultimoEvento)}
            className={`min-h-12 rounded-lg px-4 font-bold disabled:opacity-60 ${
              tipo === 'excluir' ? 'bg-red-600 text-white' : 'bg-[#38BDF8] text-slate-950'
            }`}
          >
            {enviando ? 'Processando...' : tipo === 'duplicar' ? 'Duplicar' : 'Excluir'}
          </button>
        </div>
      </div>
    </div>
  )
}

function LinhaCategoria({
  categoria,
  valores,
  erros,
  avisos,
  atualizar,
  mobile,
}: {
  categoria: Categoria
  valores: ValoresCampo
  erros: Record<string, string>
  avisos: Record<string, string>
  atualizar: (categoria: Categoria, campo: 'sem' | 'com', valor: string) => void
  mobile: boolean
}) {
  const ajuda =
    categoria === 'salgado' || categoria === 'doce'
      ? 'Unidades por adulto'
      : categoria === 'bolo'
        ? 'Fatias de cerca de 100 g por adulto'
        : 'Copos de 500 ml por adulto'

  function campo(campo: 'sem' | 'com', rotulo: string) {
    const chave = `${categoria}-${campo}`
    return (
      <label className="flex min-w-0 flex-col gap-2 font-semibold">
        {mobile && <span className="text-sm">{rotulo}</span>}
        <input
          inputMode="decimal"
          value={valores[campo]}
          onChange={(event) => atualizar(categoria, campo, event.target.value)}
          aria-label={`${rotulosCategoria[categoria]} — ${rotulo}`}
          aria-invalid={Boolean(erros[chave])}
          aria-describedby={`${chave}-ajuda ${erros[chave] ? `${chave}-erro` : ''} ${avisos[chave] ? `${chave}-aviso` : ''}`}
          className="min-h-12 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 text-base"
        />
        <span id={`${chave}-ajuda`} className="text-xs font-normal text-slate-300">{ajuda}</span>
        <span className="text-xs font-normal text-sky-200">
          {equivalente(categoria, valores[campo])}
        </span>
        {erros[chave] && (
          <span id={`${chave}-erro`} role="alert" className="text-xs font-normal text-red-300">
            {erros[chave]}
          </span>
        )}
        {avisos[chave] && (
          <span id={`${chave}-aviso`} role="status" className="text-xs font-normal text-amber-300">
            {avisos[chave]}
          </span>
        )}
      </label>
    )
  }

  if (mobile) {
    return (
      <article className="rounded-2xl border border-slate-700 bg-[#1E293B] p-4">
        <h2 className="mb-4 text-lg font-bold">{rotulosCategoria[categoria]}</h2>
        <div className="grid gap-4">
          {campo('sem', 'Por adulto, sem refeição')}
          {campo('com', 'Por adulto, com refeição')}
        </div>
      </article>
    )
  }

  return (
    <tr className="border-t border-slate-700 align-top">
      <th scope="row" className="px-4 py-5">
        <span className="font-bold">{rotulosCategoria[categoria]}</span>
        <span className="mt-1 block text-xs font-normal text-slate-300">{ajuda}</span>
      </th>
      <td className="px-4 py-4">{campo('sem', 'Por adulto, sem refeição')}</td>
      <td className="px-4 py-4">{campo('com', 'Por adulto, com refeição')}</td>
    </tr>
  )
}
