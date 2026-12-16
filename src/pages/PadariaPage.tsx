import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  buscarCatalogoPadaria,
  type PadariaCatalogo,
} from '../lib/padarias'
import {
  ajustarQuantidade,
  calcular,
  QUANTIDADE_MAXIMA,
  recalcularTotais,
  type ProdutoCalculo,
  type ResultadoCalculo,
} from '../lib/calculo'
import type { Categoria } from '../lib/database.types'
import { formatarMoeda, formatarQuantidade } from '../lib/formatacao'
import {
  montarTextoLeitura,
  type ResumoEventoLeitura,
} from '../lib/leitura'
import {
  custoMedioPorConvidado,
  subtotalPorCategoria,
} from '../lib/resumoResultado'
import {
  categoriasSemRegraParaEvento,
  resultadoValido,
  resultadoVazio,
  temCatalogoConfigurado,
} from '../lib/estadosResultado'
import {
  filtrarCatalogoSelecionado,
  type SelecaoCatalogo,
} from '../lib/selecaoCatalogo'
import { BotaoBaixarPdfOrcamento } from '../components/BotaoBaixarPdfOrcamento'
import { BotaoImprimirOrcamento } from '../components/BotaoImprimirOrcamento'
import { montarModeloOrcamento } from '../lib/modeloOrcamento'
import { rotularTipoEvento, rotulosCategoria } from '../lib/rotulos'
import { getSupabaseClient } from '../lib/supabase'
import { formatarProtocolo } from '../lib/pedidos'
import {
  montarLinkWhatsApp,
  montarMensagemParaPadaria,
  normalizarTelefoneBR,
  type TelefoneNormalizado,
} from '../lib/whatsapp'

type Estado =
  | { status: 'carregando' }
  | { status: 'erro' }
  | { status: 'nao-encontrada' }
  | { status: 'catalogo-indisponivel' }
  | { status: 'carregado'; catalogo: PadariaCatalogo }

type DadosFormulario = {
  tipo_evento: string
  duracao_horas: string
  adultos: string
  criancas: string
  com_refeicao: boolean
  nome: string
  contato: string
  selecao: SelecaoCatalogo
}

type CampoFormulario = Exclude<keyof DadosFormulario, 'selecao'>
type ErrosFormulario = Partial<Record<CampoFormulario | 'selecao', string>>
type Etapa = 1 | 2 | 3 | 4

type Formulario = {
  dados: DadosFormulario
  etapa: Etapa
  erros: ErrosFormulario
}

type PedidoSalvo = {
  id: string
  protocolo: string
  nome: string
  contato: string
  tipoEvento: string
  adultos: number
  criancas: number
  duracaoHoras: number
  comRefeicao: boolean
  itens: ResultadoCalculo['itens']
  total: number
}

function converterProdutoCalculo(
  produto: PadariaCatalogo['produtos'][number],
): ProdutoCalculo {
  return {
    id: produto.id,
    nome: produto.nome,
    categoria: produto.categoria,
    rendimento: produto.rendimento,
    passo: produto.passo,
    preco: produto.preco,
    ativo: produto.ativo,
  }
}

const formularioInicial: Formulario = {
  dados: {
    tipo_evento: '',
    duracao_horas: '',
    adultos: '',
    criancas: '',
    com_refeicao: false,
    nome: '',
    contato: '',
    selecao: {
      categoriasAtivas: {
        salgado: true,
        doce: true,
        bolo: true,
        bebida: true,
      },
      produtoIds: [],
    },
  },
  etapa: 1,
  erros: {},
}

const classesCampo =
  'mt-2 min-h-12 w-full rounded-xl border border-slate-600 bg-[#0F172A] px-4 py-3 text-base text-slate-100 outline-none transition focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30'

const velocidadesLeitura = [
  { valor: 0.75, rotulo: '0,75x' },
  { valor: 1, rotulo: '1x' },
  { valor: 1.25, rotulo: '1,25x' },
  { valor: 1.5, rotulo: '1,5x' },
] as const
type VelocidadeLeitura = (typeof velocidadesLeitura)[number]['valor']
const chaveVelocidadeLeitura = 'pedecerto-velocidade-leitura'

function lerVelocidadeLeitura(): VelocidadeLeitura {
  try {
    const velocidadeSalva = Number(
      window.localStorage.getItem(chaveVelocidadeLeitura),
    )
    return (
      velocidadesLeitura.find(
        (velocidade) => velocidade.valor === velocidadeSalva,
      )?.valor ?? 1
    )
  } catch {
    return 1
  }
}

function detectarLeituraDisponivel(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.speechSynthesis?.speak === 'function' &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    )
  } catch {
    return false
  }
}

const categoriasResultado: { categoria: Categoria; nome: string }[] = (
  Object.entries(rotulosCategoria) as [Categoria, string][]
).map(([categoria, nome]) => ({ categoria, nome }))

function criarSelecaoInicial(produtos: ProdutoCalculo[]): SelecaoCatalogo {
  return {
    categoriasAtivas: {
      salgado: true,
      doce: true,
      bolo: true,
      bebida: true,
    },
    produtoIds: categoriasResultado.flatMap(({ categoria }) =>
      produtos
        .filter((produto) => produto.ativo && produto.categoria === categoria)
        .slice(0, 2)
        .map((produto) => produto.id),
    ),
  }
}

function validarEtapaUm(
  dados: DadosFormulario,
  tiposEvento: string[],
): ErrosFormulario {
  const erros: ErrosFormulario = {}
  const duracao = Number(dados.duracao_horas)

  if (!tiposEvento.includes(dados.tipo_evento)) {
    erros.tipo_evento = 'Selecione o tipo de evento.'
  }
  if (
    dados.duracao_horas.trim() === '' ||
    !Number.isFinite(duracao) ||
    duracao < 1 ||
    duracao > 12
  ) {
    erros.duracao_horas = 'Informe uma duração entre 1 e 12 horas.'
  }

  return erros
}

function validarEtapaDois(dados: DadosFormulario): ErrosFormulario {
  const erros: ErrosFormulario = {}
  const adultos = Number(dados.adultos)
  const criancas = Number(dados.criancas)

  if (
    dados.adultos.trim() === '' ||
    !Number.isInteger(adultos) ||
    adultos < 0
  ) {
    erros.adultos = 'Informe um número inteiro maior ou igual a zero.'
  }
  if (
    dados.criancas.trim() === '' ||
    !Number.isInteger(criancas) ||
    criancas < 0
  ) {
    erros.criancas = 'Informe um número inteiro maior ou igual a zero.'
  }
  if (
    !erros.adultos &&
    !erros.criancas &&
    adultos + criancas < 1
  ) {
    erros.criancas = 'Informe pelo menos 1 convidado entre adultos e crianças.'
  }

  return erros
}

function validarContatoParaOrcamento(dados: DadosFormulario): ErrosFormulario {
  const erros: ErrosFormulario = {}
  if (dados.nome.trim().length < 2) {
    erros.nome = 'Informe seu nome.'
  }
  if (dados.contato.trim().length < 5) {
    erros.contato = 'Informe um contato válido.'
  }
  return erros
}

function validarSelecao(
  dados: DadosFormulario,
  produtos: ProdutoCalculo[],
): ErrosFormulario {
  const produtoIds = new Set(dados.selecao.produtoIds)
  const categoriasSemProduto = categoriasResultado
    .filter(
      ({ categoria }) =>
        dados.selecao.categoriasAtivas[categoria] &&
        !produtos.some(
          (produto) =>
            produto.ativo &&
            produto.categoria === categoria &&
            produtoIds.has(produto.id),
        ),
    )
    .map(({ nome }) => nome)

  return categoriasSemProduto.length > 0
    ? {
        selecao: `Marque pelo menos um produto em cada categoria incluída: ${categoriasSemProduto.join(', ')}. Desative categorias sem produtos que não deseja incluir.`,
      }
    : {}
}

export function PadariaPage() {
  const { slug = '' } = useParams()
  return <ConteudoPadaria key={slug} slug={slug} />
}

function ConteudoPadaria({ slug }: { slug: string }) {
  const [estado, setEstado] = useState<Estado>({ status: 'carregando' })
  const [formulario, setFormulario] = useState<Formulario>(formularioInicial)
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null)
  const [sugestao, setSugestao] = useState<ResultadoCalculo | null>(null)
  const [erroCalculo, setErroCalculo] = useState<string | null>(null)
  const [categoriasAbertas, setCategoriasAbertas] = useState<
    Record<Categoria, boolean>
  >({
    salgado: true,
    doce: true,
    bolo: true,
    bebida: true,
  })
  const [anuncio, setAnuncio] = useState('')
  const [leituraDisponivel] = useState(detectarLeituraDisponivel)
  const [velocidadeLeitura, setVelocidadeLeitura] =
    useState<VelocidadeLeitura>(lerVelocidadeLeitura)
  const [leituraAtiva, setLeituraAtiva] = useState(false)
  const [leituraPausada, setLeituraPausada] = useState(false)
  const [telefonePadaria, setTelefonePadaria] =
    useState<TelefoneNormalizado | null>(null)
  const [pedidoSalvo, setPedidoSalvo] = useState<PedidoSalvo | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState('')
  const [statusCopia, setStatusCopia] = useState('')
  const [mostrarCopiaManual, setMostrarCopiaManual] = useState(false)
  const campoCopiaRef = useRef<HTMLTextAreaElement>(null)
  const utteranceAtual = useRef<SpeechSynthesisUtterance | null>(null)
  const textoLeituraAtual = useRef('')
  const tituloResultadoRef = useRef<HTMLHeadingElement>(null)
  const tituloFormularioRef = useRef<HTMLHeadingElement>(null)

  const carregarCatalogo = useCallback(async () => {
    setEstado({ status: 'carregando' })
    setResultado(null)
    setSugestao(null)
    setErroCalculo(null)
    setPedidoSalvo(null)
    setTelefonePadaria(null)
    setErroEnvio('')
    setStatusCopia('')
    setMostrarCopiaManual(false)

    try {
      const catalogo = await buscarCatalogoPadaria(slug)
      if (!catalogo) {
        setEstado({ status: 'nao-encontrada' })
        return
      }

      const produtos = catalogo.produtos.map(converterProdutoCalculo)
      if (!temCatalogoConfigurado(produtos, catalogo.regras)) {
        setEstado({ status: 'catalogo-indisponivel' })
        return
      }

      setTelefonePadaria(normalizarTelefoneBR(catalogo.padaria.whatsapp))

      setFormulario((atual) => ({
        ...atual,
        dados: {
          ...atual.dados,
          selecao: criarSelecaoInicial(produtos),
        },
      }))
      setEstado({ status: 'carregado', catalogo })
    } catch (erro: unknown) {
      console.error('Falha ao carregar o catálogo da padaria.', erro)
      setEstado({ status: 'erro' })
    }
  }, [slug])

  useEffect(() => {
    void carregarCatalogo()
  }, [carregarCatalogo])

  const temResultado = resultado !== null
  const telaAtual = temResultado ? 'resultado' : `etapa-${formulario.etapa}`

  useEffect(() => {
    try {
      window.localStorage.setItem(
        chaveVelocidadeLeitura,
        String(velocidadeLeitura),
      )
    } catch {
      // A leitura continua disponível mesmo quando o navegador bloqueia armazenamento.
    }
  }, [velocidadeLeitura])

  useEffect(() => {
    if (
      leituraDisponivel &&
      (window.speechSynthesis.speaking || window.speechSynthesis.paused)
    ) {
      window.speechSynthesis.cancel()
      utteranceAtual.current = null
    }
    if (temResultado) {
      tituloResultadoRef.current?.focus()
    } else {
      tituloFormularioRef.current?.focus()
    }
  }, [leituraDisponivel, telaAtual, temResultado])

  useEffect(
    () => () => {
      if (leituraDisponivel) window.speechSynthesis.cancel()
    },
    [leituraDisponivel],
  )

  const tiposEvento =
    estado.status === 'carregado'
      ? [...new Set(estado.catalogo.regras.map((regra) => regra.tipo_evento))]
      : []

  function rotuloDoEvento(tipoEvento: string): string {
    const regra = estado.status === 'carregado'
      ? estado.catalogo.regras.find((item) => item.tipo_evento === tipoEvento)
      : undefined
    return rotularTipoEvento(tipoEvento, regra?.rotulo)
  }

  function atualizarCampo<K extends CampoFormulario>(
    campo: K,
    valor: DadosFormulario[K],
  ) {
    setFormulario((atual) => {
      const erros = { ...atual.erros }
      delete erros[campo]
      if (campo === 'adultos' || campo === 'criancas') {
        delete erros.adultos
        delete erros.criancas
      }

      return {
        ...atual,
        dados: { ...atual.dados, [campo]: valor },
        erros,
      }
    })
  }

  function continuar() {
    const erros =
      formulario.etapa === 1
        ? validarEtapaUm(formulario.dados, tiposEvento)
        : formulario.etapa === 2
          ? validarEtapaDois(formulario.dados)
          : estado.status === 'carregado'
            ? validarSelecao(
                formulario.dados,
                estado.catalogo.produtos.map(converterProdutoCalculo),
              )
            : {}

    if (Object.keys(erros).length > 0) {
      setFormulario((atual) => ({ ...atual, erros }))
      setAnuncio(`Erro de validação: ${Object.values(erros).join(' ')}`)
      return
    }

    pararLeitura()
    setFormulario((atual) => ({
      ...atual,
      etapa: (atual.etapa + 1) as Etapa,
      erros: {},
    }))
    setAnuncio(`Etapa ${formulario.etapa + 1} de 4.`)
  }

  function voltar() {
    pararLeitura()
    setFormulario((atual) => ({
      ...atual,
      etapa: (atual.etapa - 1) as Etapa,
      erros: {},
    }))
    setAnuncio(`Etapa ${formulario.etapa - 1} de 4.`)
  }

  function calcularOrcamento() {
    if (estado.status !== 'carregado') return

    pararLeitura()
    const regrasDoEvento = estado.catalogo.regras.filter(
      (regra) => regra.tipo_evento === formulario.dados.tipo_evento,
    )
    const produtosDoCatalogo =
      estado.catalogo.produtos.map(converterProdutoCalculo)
    const { produtos, regras } = filtrarCatalogoSelecionado(
      produtosDoCatalogo,
      regrasDoEvento,
      formulario.dados.selecao,
    )

    const novoResultado = calcular(
      {
        adultos: Number(formulario.dados.adultos),
        criancas: Number(formulario.dados.criancas),
        comRefeicao: formulario.dados.com_refeicao,
        duracaoHoras: Number(formulario.dados.duracao_horas),
      },
      regras,
      produtos,
    )
    if (!resultadoValido(novoResultado)) {
      setResultado(null)
      setSugestao(null)
      setErroCalculo(
        'Não foi possível calcular o orçamento com estes dados.',
      )
      setAnuncio(
        'Erro no cálculo. Não foi possível gerar um resultado válido.',
      )
      return
    }
    setErroCalculo(null)
    setResultado(novoResultado)
    setSugestao(novoResultado)
    setCategoriasAbertas({
      salgado: true,
      doce: true,
      bolo: true,
      bebida: true,
    })
    const quantidadeItens = novoResultado.itens.length
    setAnuncio(
      `Resultado pronto: ${quantidadeItens} ${
        quantidadeItens === 1 ? 'item' : 'itens'
      }, total ${formatarMoeda(novoResultado.total)}.`,
    )
  }

  async function salvarPedido() {
    if (estado.status !== 'carregado' || !resultado) return

    const errosContato = validarContatoParaOrcamento(formulario.dados)
    if (Object.keys(errosContato).length > 0) {
      setFormulario((atual) => ({ ...atual, erros: errosContato }))
      setAnuncio(`Erro de validação: ${Object.values(errosContato).join(' ')}`)
      return
    }
    if (resultado.itens.length === 0) {
      setErroEnvio('Selecione pelo menos um item antes de salvar o pedido.')
      return
    }

    setSalvando(true)
    setErroEnvio('')
    try {
      const id =
        typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `00000000-0000-4000-8000-${Date.now().toString().padStart(12, '0')}`
      const supabase = getSupabaseClient()
      const { error } = await supabase.rpc('criar_orcamento', {
        p_id: id,
        p_slug: estado.catalogo.padaria.slug,
        p_tipo_evento: formulario.dados.tipo_evento,
        p_adultos: Number(formulario.dados.adultos),
        p_criancas: Number(formulario.dados.criancas),
        p_com_refeicao: formulario.dados.com_refeicao,
        p_nome: formulario.dados.nome.trim(),
        p_contato: formulario.dados.contato.trim(),
        p_itens: resultado.itens.map((item) => ({
          produto_id: item.produto.id,
          quantidade: item.quantidade,
        })),
      })
      if (error) throw new Error(error.message)

      setPedidoSalvo({
        id,
        protocolo: formatarProtocolo(id),
        nome: formulario.dados.nome.trim(),
        contato: formulario.dados.contato.trim(),
        tipoEvento: rotuloDoEvento(formulario.dados.tipo_evento),
        adultos: Number(formulario.dados.adultos),
        criancas: Number(formulario.dados.criancas),
        duracaoHoras: Number(formulario.dados.duracao_horas),
        comRefeicao: formulario.dados.com_refeicao,
        itens: resultado.itens,
        total: resultado.total,
      })
      setStatusCopia('')
      setMostrarCopiaManual(false)
      setAnuncio('Pedido enviado e salvo com sucesso.')
    } catch {
      setErroEnvio('Não foi possível salvar o pedido. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  function montarMensagemSalva(pedido: PedidoSalvo): string {
    return montarMensagemParaPadaria({
      protocolo: pedido.protocolo,
      tipoEvento: pedido.tipoEvento,
      adultos: pedido.adultos,
      criancas: pedido.criancas,
      duracaoHoras: pedido.duracaoHoras,
      comRefeicao: pedido.comRefeicao,
      itens: pedido.itens.map((item) => ({
        nome: item.produto.nome,
        unidade:
          item.produto.rendimento >= 100 ? 'cento' : 'unidade',
        quantidade: item.quantidade,
        subtotal: item.subtotal,
      })),
      total: pedido.total,
      nome: pedido.nome,
      contato: pedido.contato,
    })
  }

  async function copiarMensagem(mensagem: string) {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard indisponível')
      }
      await navigator.clipboard.writeText(mensagem)
      setStatusCopia('Mensagem copiada')
      setMostrarCopiaManual(false)
    } catch {
      setMostrarCopiaManual(true)
      setStatusCopia('Selecione e copie a mensagem manualmente.')
      window.requestAnimationFrame(() => {
        campoCopiaRef.current?.focus()
        campoCopiaRef.current?.select()
      })
    }
  }

  function alterarQuantidade(produtoId: string, quantidade: number) {
    if (!resultado) return
    const atualizado = ajustarQuantidade(resultado, produtoId, quantidade)
    if (!resultadoValido(atualizado)) {
      setResultado(null)
      setSugestao(null)
      setErroCalculo(
        'Não foi possível calcular o orçamento com estes dados.',
      )
      setAnuncio('Erro no cálculo. Não foi possível gerar um resultado válido.')
      return
    }
    setResultado(atualizado)
    const item = atualizado.itens.find(
      (atual) => atual.produto.id === produtoId,
    )
    if (item) {
      setAnuncio(
        `${item.produto.nome}: subtotal ${formatarMoeda(item.subtotal)}. Total geral ${formatarMoeda(atualizado.total)}.`,
      )
    }
  }

  function alterarPorPasso(produtoId: string, quantidade: number) {
    alterarQuantidade(produtoId, Math.round(quantidade * 1e10) / 1e10)
  }

  function restaurarSugestao() {
    if (!sugestao) return
    const restaurado = recalcularTotais(sugestao.itens)
    if (!resultadoValido(restaurado)) {
      setResultado(null)
      setSugestao(null)
      setErroCalculo(
        'Não foi possível calcular o orçamento com estes dados.',
      )
      setAnuncio('Erro no cálculo. Não foi possível gerar um resultado válido.')
      return
    }
    setErroCalculo(null)
    setResultado(restaurado)
    setAnuncio(`Sugestão restaurada. Total geral ${formatarMoeda(restaurado.total)}.`)
  }

  function refazerCalculo() {
    pararLeitura()
    setResultado(null)
    setSugestao(null)
    setPedidoSalvo(null)
    setErroEnvio('')
    setStatusCopia('')
    setMostrarCopiaManual(false)
    setErroCalculo(null)
    setCategoriasAbertas({
      salgado: true,
      doce: true,
      bolo: true,
      bebida: true,
    })
    setFormulario((atual) => ({ ...atual, etapa: 1, erros: {} }))
    setAnuncio('')
  }

  function alternarCategoria(categoria: Categoria) {
    const ativa = !formulario.dados.selecao.categoriasAtivas[categoria]
    const nome = rotulosCategoria[categoria]
    setFormulario((atual) => {
      const erros = { ...atual.erros }
      delete erros.selecao
      return {
        ...atual,
        dados: {
          ...atual.dados,
          selecao: {
            ...atual.dados.selecao,
            categoriasAtivas: {
              ...atual.dados.selecao.categoriasAtivas,
              [categoria]: ativa,
            },
          },
        },
        erros,
      }
    })
    setAnuncio(
      `Categoria ${nome} ${ativa ? 'ativada' : 'desativada'} na seleção.`,
    )
  }

  function alternarProduto(produto: ProdutoCalculo) {
    const selecionado = formulario.dados.selecao.produtoIds.includes(
      produto.id,
    )
    setFormulario((atual) => {
      const erros = { ...atual.erros }
      delete erros.selecao
      return {
        ...atual,
        dados: {
          ...atual.dados,
          selecao: {
            ...atual.dados.selecao,
            produtoIds: selecionado
              ? atual.dados.selecao.produtoIds.filter(
                  (produtoId) => produtoId !== produto.id,
                )
              : [...atual.dados.selecao.produtoIds, produto.id],
          },
        },
        erros,
      }
    })
    setAnuncio(
      `${produto.nome} foi ${selecionado ? 'desmarcado' : 'marcado'} na seleção.`,
    )
  }

  function falar(texto: string, velocidade = velocidadeLeitura) {
    if (!leituraDisponivel) return

    const sintetizador = window.speechSynthesis
    sintetizador.cancel()
    const utterance = new SpeechSynthesisUtterance(texto)
    utterance.lang = 'pt-BR'
    utterance.rate = velocidade
    const vozes = sintetizador.getVoices()
    utterance.voice =
      vozes.find((voz) => voz.lang.toLowerCase() === 'pt-br') ??
      vozes.find((voz) => voz.lang.toLowerCase().startsWith('pt-')) ??
      null
    textoLeituraAtual.current = texto
    utteranceAtual.current = utterance
    utterance.onstart = () => {
      if (utteranceAtual.current !== utterance) return
      setLeituraAtiva(true)
      setLeituraPausada(false)
    }
    utterance.onpause = () => {
      if (utteranceAtual.current === utterance) setLeituraPausada(true)
    }
    utterance.onresume = () => {
      if (utteranceAtual.current === utterance) setLeituraPausada(false)
    }
    utterance.onend = () => {
      if (utteranceAtual.current !== utterance) return
      utteranceAtual.current = null
      setLeituraAtiva(false)
      setLeituraPausada(false)
    }
    utterance.onerror = () => {
      if (utteranceAtual.current !== utterance) return
      utteranceAtual.current = null
      setLeituraAtiva(false)
      setLeituraPausada(false)
    }
    setLeituraAtiva(true)
    setLeituraPausada(false)
    sintetizador.speak(utterance)
  }

  function pararLeitura() {
    if (leituraDisponivel) window.speechSynthesis.cancel()
    utteranceAtual.current = null
    setLeituraAtiva(false)
    setLeituraPausada(false)
  }

  function alternarPausaLeitura() {
    if (!leituraDisponivel) return
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume()
      setLeituraPausada(false)
    } else {
      window.speechSynthesis.pause()
      setLeituraPausada(true)
    }
  }

  function alterarVelocidadeLeitura(valor: string) {
    const novaVelocidade = velocidadesLeitura.find(
      (velocidade) => velocidade.valor === Number(valor),
    )?.valor
    if (!novaVelocidade) return
    setVelocidadeLeitura(novaVelocidade)
    if (leituraAtiva && textoLeituraAtual.current) {
      falar(textoLeituraAtual.current, novaVelocidade)
    }
  }

  function controlesLeitura(texto: string, rotulo: string) {
    if (!leituraDisponivel) return null

    return (
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <button
          type="button"
          aria-label={`${rotulo} em voz alta`}
          onClick={() => falar(texto)}
          className="min-h-11 rounded-xl border border-[#38BDF8] px-4 font-semibold text-[#38BDF8] hover:bg-sky-400/10"
        >
          {rotulo}
        </button>
        {leituraAtiva && (
          <>
            <button
              type="button"
              aria-label={leituraPausada ? 'Continuar leitura' : 'Pausar leitura'}
              onClick={alternarPausaLeitura}
              className="min-h-11 rounded-xl border border-slate-500 px-4 font-semibold text-slate-100 hover:bg-slate-700"
            >
              {leituraPausada ? 'Continuar' : 'Pausar'}
            </button>
            <button
              type="button"
              aria-label="Parar leitura"
              onClick={pararLeitura}
              className="min-h-11 rounded-xl border border-slate-500 px-4 font-semibold text-slate-100 hover:bg-slate-700"
            >
              Parar
            </button>
          </>
        )}
        <label className="text-sm text-slate-200">
          Velocidade da leitura
          <select
            value={velocidadeLeitura}
            onChange={(evento) =>
              alterarVelocidadeLeitura(evento.currentTarget.value)
            }
            className="ml-2 min-h-11 rounded-lg border border-slate-600 bg-[#0F172A] px-3 text-slate-100"
          >
            {velocidadesLeitura.map((velocidade) => (
              <option key={velocidade.valor} value={velocidade.valor}>
                {velocidade.rotulo}
              </option>
            ))}
          </select>
        </label>
      </div>
    )
  }

  const resumoLeitura: ResumoEventoLeitura = {
    tipoEvento: rotuloDoEvento(formulario.dados.tipo_evento),
    adultos: Number(formulario.dados.adultos),
    criancas: Number(formulario.dados.criancas),
    duracaoHoras: Number(formulario.dados.duracao_horas),
    comRefeicao: formulario.dados.com_refeicao,
  }
  const categoriasSemRegraResultado =
    estado.status === 'carregado'
      ? categoriasSemRegraParaEvento(
          estado.catalogo.produtos.map((produto) => ({
            categoria: produto.categoria,
          })) ?? [],
          estado.catalogo.regras.map((regra) => ({
            categoria: regra.categoria,
            tipo_evento: regra.tipo_evento,
          })),
          formulario.dados.tipo_evento,
        ).map((categoria) =>
          categoriasResultado.find((item) => item.categoria === categoria)
            ?.nome ?? categoria,
        )
      : []

  const produtosAtivos =
    estado.status === 'carregado'
      ? estado.catalogo.produtos.filter((produto) => produto.ativo)
      : []
  const resumoSelecao = categoriasResultado
    .map(({ categoria, nome }) => {
      if (!formulario.dados.selecao.categoriasAtivas[categoria]) {
        return `${nome} não incluídos`
      }
      const nomesProdutos = produtosAtivos
        .filter(
          (produto) =>
            produto.categoria === categoria &&
            formulario.dados.selecao.produtoIds.includes(produto.id),
        )
        .map((produto) => produto.nome)
      return `${nome}: ${nomesProdutos.join(', ') || 'nenhum produto marcado'}`
    })
    .join('. ')
  const textoTelaFormulario =
    formulario.etapa === 1
      ? 'Etapa 1 de 4. Sobre o evento. Selecione o tipo de evento e informe a duração em horas, entre 1 e 12.'
      : formulario.etapa === 2
        ? 'Etapa 2 de 4. Sobre os convidados. Informe o número de adultos, o número de crianças e se haverá refeição.'
        : formulario.etapa === 3
          ? `Etapa 3 de 4. O que você quer incluir? Ative ou desative categorias e marque ao menos um produto em cada categoria incluída. ${resumoSelecao}.`
          : `Etapa 4 de 4. Revise os dados: evento ${rotuloDoEvento(formulario.dados.tipo_evento)}, duração ${formatarQuantidade(Number(formulario.dados.duracao_horas))} horas, ${formulario.dados.adultos} adultos e ${formulario.dados.criancas} crianças. ${resumoSelecao}. Confirme se haverá refeição e selecione Calcular.`

  return (
    <section className="mx-auto min-w-0 max-w-2xl">
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {anuncio}
      </p>
      {estado.status === 'carregando' && (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="mt-6"
        >
          <h1 className="text-3xl font-bold tracking-tight">
            Carregando orçamento
          </h1>
          <p className="mt-2 text-slate-300">
            Carregando as informações da padaria...
          </p>
          <div className="mt-6 space-y-4" aria-hidden="true">
            <div className="h-28 animate-pulse rounded-2xl bg-slate-700/70" />
            <div className="h-16 animate-pulse rounded-2xl bg-slate-700/70" />
            <div className="h-16 animate-pulse rounded-2xl bg-slate-700/70" />
          </div>
        </div>
      )}
      {estado.status === 'erro' && (
        <div
          role="alert"
          aria-live="assertive"
          className="mt-6 rounded-2xl border border-red-400/40 bg-[#1E293B] p-6 text-red-200"
        >
          <h1 className="text-xl font-semibold">
            Não foi possível carregar esta padaria.
          </h1>
          <p className="mt-2 text-slate-300">
            Verifique sua conexão e tente novamente.
          </p>
          <button
            type="button"
            onClick={() => void carregarCatalogo()}
            className="mt-5 min-h-12 rounded-xl bg-[#38BDF8] px-5 font-semibold text-slate-950 outline-none focus:ring-2 focus:ring-[#38BDF8] focus:ring-offset-2 focus:ring-offset-[#0F172A]"
          >
            Tentar de novo
          </button>
        </div>
      )}
      {estado.status === 'nao-encontrada' && (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-6"
        >
          <h1 className="text-xl font-semibold">Padaria não encontrada</h1>
          <p className="mt-2 text-slate-300">
            Confira o link e tente novamente.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-[#38BDF8] px-5 font-semibold text-slate-950"
          >
            Ir para a página inicial
          </Link>
        </div>
      )}
      {estado.status === 'catalogo-indisponivel' && (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-6"
        >
          <h1 className="text-xl font-semibold">
            Esta padaria ainda não configurou o catálogo
          </h1>
          <p className="mt-2 text-slate-300">
            Volte novamente mais tarde ou entre em contato com a padaria.
          </p>
        </div>
      )}
      {estado.status === 'carregado' && (
        <>
          <header className="mb-6 mt-6">
            <p className="text-sm font-semibold uppercase tracking-wide text-[#38BDF8]">
              Orçamento para evento
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              {estado.catalogo.padaria.nome}
            </h1>
          </header>

          {pedidoSalvo ? (
            (() => {
              const mensagem = montarMensagemSalva(pedidoSalvo)
              const numeroValido =
                telefonePadaria?.tipo === 'celular'
                  ? telefonePadaria.numero
                  : null
              // Documento para impressão montado só com dados já em
              // memória: itens/quantidades/total que o cliente viu,
              // protocolo, nome/contato digitados e a padaria carregada.
              const modeloDocumento = montarModeloOrcamento({
                id: pedidoSalvo.id,
                padaria: {
                  nome: estado.catalogo.padaria.nome,
                  whatsapp: estado.catalogo.padaria.whatsapp,
                },
                emitidoEm: new Date(),
                evento: {
                  tipoEvento: pedidoSalvo.tipoEvento,
                  rotuloTipoEvento: pedidoSalvo.tipoEvento,
                  adultos: pedidoSalvo.adultos,
                  criancas: pedidoSalvo.criancas,
                  duracaoHoras: pedidoSalvo.duracaoHoras,
                  comRefeicao: pedidoSalvo.comRefeicao,
                },
                itens: pedidoSalvo.itens.map((item) => ({
                  nome: item.produto.nome,
                  categoria: item.produto.categoria,
                  quantidade: item.quantidade,
                  valorUnitario: item.produto.preco,
                })),
                cliente: {
                  nome: pedidoSalvo.nome,
                  contato: pedidoSalvo.contato,
                },
              })
              return (
                <section aria-labelledby="pedido-sucesso-titulo">
                  <div className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5 shadow-xl sm:p-8">
                    <p className="text-sm font-semibold uppercase tracking-wide text-[#38BDF8]">
                      Pedido salvo
                    </p>
                    <h2
                      id="pedido-sucesso-titulo"
                      tabIndex={-1}
                      className="mt-2 text-2xl font-bold"
                    >
                      Orçamento enviado
                    </h2>
                    <p className="mt-3 text-slate-300">
                      Protocolo {pedidoSalvo.protocolo}
                    </p>

                    {numeroValido ? (
                      <a
                        href={montarLinkWhatsApp(numeroValido, mensagem)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Enviar para a padaria pelo WhatsApp (abre em uma nova aba)"
                        className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#38BDF8] px-5 font-bold text-slate-950 transition hover:bg-sky-300"
                      >
                        Enviar para a padaria pelo WhatsApp
                      </a>
                    ) : (
                      <p className="mt-5 text-slate-300">
                        A padaria responderá pelo contato que você informou.
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => void copiarMensagem(mensagem)}
                      className="mt-3 min-h-11 w-full rounded-xl border border-slate-500 px-5 font-semibold text-slate-100 transition hover:bg-slate-700"
                    >
                      Copiar mensagem
                    </button>
                    <div className="mt-3 grid gap-3">
                      <BotaoImprimirOrcamento
                        modelo={modeloDocumento}
                        className="min-h-11 w-full rounded-xl border border-slate-500 px-5 font-semibold text-slate-100 transition hover:bg-slate-700"
                      />
                      <BotaoBaixarPdfOrcamento
                        modelo={modeloDocumento}
                        className="min-h-11 w-full rounded-xl border border-slate-500 px-5 font-semibold text-slate-100 transition hover:bg-slate-700 disabled:cursor-wait disabled:opacity-70"
                      />
                    </div>
                    <p
                      aria-live="polite"
                      className="mt-3 min-h-6 text-sm text-slate-300"
                    >
                      {statusCopia}
                    </p>
                    {mostrarCopiaManual && (
                      <div className="mt-3">
                        <label
                          htmlFor="mensagem-copia-manual"
                          className="block text-sm font-medium text-slate-200"
                        >
                          Mensagem para copiar manualmente
                        </label>
                        <textarea
                          ref={campoCopiaRef}
                          id="mensagem-copia-manual"
                          readOnly
                          value={mensagem}
                          className="mt-2 min-h-40 w-full rounded-xl border border-slate-600 bg-[#0F172A] p-3 text-sm text-slate-100"
                        />
                      </div>
                    )}
                  </div>
                </section>
              )
            })()
          ) : erroCalculo ? (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-2xl border border-red-400/40 bg-[#1E293B] p-6 text-red-200"
            >
              <h2 className="text-xl font-semibold">Erro no cálculo</h2>
              <p className="mt-2 text-slate-300">{erroCalculo}</p>
              <button
                type="button"
                onClick={refazerCalculo}
                className="mt-5 min-h-12 rounded-xl border border-slate-500 px-5 font-semibold text-slate-100"
              >
                Refazer cálculo
              </button>
            </div>
          ) : resultado ? (
            <section aria-labelledby="resultado-titulo">
              <div className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5 shadow-xl sm:p-8">
                <p className="text-sm font-semibold uppercase tracking-wide text-[#38BDF8]">
                  Resultado do cálculo
                </p>
                <h2
                  id="resultado-titulo"
                  ref={tituloResultadoRef}
                  tabIndex={-1}
                  className="mt-2 text-2xl font-bold"
                >
                  Resumo do evento
                </h2>
                {controlesLeitura(
                  montarTextoLeitura(resultado, resumoLeitura),
                  'Ouvir resultado',
                )}
                <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-600/70 bg-[#0F172A] p-4">
                    <dt className="text-sm text-slate-400">Total geral</dt>
                    <dd className="mt-1 text-xl font-bold text-[#38BDF8]">
                      {formatarMoeda(resultado.total)}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-600/70 bg-[#0F172A] p-4">
                    <dt className="text-sm text-slate-400">Convidados</dt>
                    <dd className="mt-1 text-xl font-bold">
                      {formatarQuantidade(
                        Number(formulario.dados.adultos) +
                          Number(formulario.dados.criancas),
                      )}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-600/70 bg-[#0F172A] p-4">
                    <dt className="text-sm text-slate-400">
                      Custo médio por convidado
                    </dt>
                    <dd className="mt-1 text-xl font-bold">
                      {formatarMoeda(
                        custoMedioPorConvidado(
                          resultado.total,
                          Number(formulario.dados.adultos),
                          Number(formulario.dados.criancas),
                        ),
                      )}
                    </dd>
                  </div>
                </dl>
                <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-slate-400">Tipo de evento</dt>
                    <dd className="mt-1 font-semibold">
                      {rotuloDoEvento(formulario.dados.tipo_evento)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Adultos</dt>
                    <dd className="mt-1 font-semibold">
                      {formatarQuantidade(
                        Number(formulario.dados.adultos),
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Crianças</dt>
                    <dd className="mt-1 font-semibold">
                      {formatarQuantidade(
                        Number(formulario.dados.criancas),
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Duração</dt>
                    <dd className="mt-1 font-semibold">
                      {formatarQuantidade(
                        Number(formulario.dados.duracao_horas),
                      )}{' '}
                      {Number(formulario.dados.duracao_horas) === 1
                        ? 'hora'
                        : 'horas'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Refeição</dt>
                    <dd className="mt-1 font-semibold">
                      {formulario.dados.com_refeicao ? 'Sim' : 'Não'}
                    </dd>
                  </div>
                </dl>
                {categoriasSemRegraResultado.length > 0 && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="mt-4 rounded-xl border border-slate-600/70 bg-[#0F172A] px-4 py-3 text-sm text-slate-300"
                  >
                    Sem regra configurada para{' '}
                    {categoriasSemRegraResultado.join(', ')} neste evento;
                    essa categoria não foi incluída no cálculo.
                  </p>
                )}
              </div>

              <div className="mt-6 space-y-6">
                {categoriasResultado.map(({ categoria, nome }) => {
                  const itens = resultado.itens.filter(
                    (item) => item.produto.categoria === categoria,
                  )
                  if (itens.length === 0) return null
                  const subtotal = subtotalPorCategoria(resultado, categoria)
                  const quantidadeOpcoes =
                    estado.status === 'carregado'
                      ? estado.catalogo.produtos.filter(
                          (produto) =>
                            produto.ativo &&
                            produto.categoria === categoria,
                        ).length
                      : 0
                  const aberta = categoriasAbertas[categoria]

                  return (
                    <section key={categoria} aria-label={nome}>
                      <h3 className="text-lg font-bold">
                        <button
                          type="button"
                          aria-expanded={aberta}
                          aria-controls={`grupo-${categoria}`}
                          onClick={() =>
                            setCategoriasAbertas((atuais) => ({
                              ...atuais,
                              [categoria]: !atuais[categoria],
                            }))
                          }
                          className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-slate-700 bg-[#1E293B] px-4 py-3 text-left text-slate-100 outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30"
                        >
                          <span>{nome}</span>
                          <span className="flex items-center gap-3">
                            <span className="text-base font-semibold text-[#38BDF8]">
                              {formatarMoeda(subtotal)}
                            </span>
                            <span aria-hidden="true" className="text-xl">
                              {aberta ? '−' : '+'}
                            </span>
                          </span>
                        </button>
                      </h3>
                      {quantidadeOpcoes > 1 && (
                        <p className="mt-2 text-sm text-slate-300">
                          Demanda dividida entre {quantidadeOpcoes} opções
                        </p>
                      )}
                      {aberta && (
                      <ul
                        id={`grupo-${categoria}`}
                        className="mt-3 grid min-w-0 gap-3"
                      >
                        {itens.map((item) => (
                          <li key={item.produto.id} className="min-w-0">
                            <article className="min-w-0 rounded-2xl border border-slate-700 bg-[#1E293B] p-5">
                              <div className="flex items-start justify-between gap-3">
                                <h4 className="min-w-0 break-words text-base font-semibold">
                                  {item.produto.nome}
                                </h4>
                                {sugestao?.itens.some(
                                  (sugerido) =>
                                    sugerido.produto.id === item.produto.id &&
                                    sugerido.quantidade !== item.quantidade,
                                ) && (
                                  <span className="shrink-0 rounded-full bg-slate-700 px-2.5 py-1 text-xs text-slate-100">
                                    Ajustado
                                  </span>
                                )}
                              </div>
                              <div className="mt-3 grid min-w-0 grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                                <div className="col-span-2 min-w-0 sm:col-span-1">
                                  <p className="text-slate-300">Quantidade</p>
                                  <div className="quantity-controls mt-1 flex min-w-0 gap-2">
                                    <button
                                      type="button"
                                      aria-label={`Diminuir quantidade de ${item.produto.nome}, ${nome}`}
                                      disabled={item.quantidade <= 0}
                                      onClick={() =>
                                        alterarPorPasso(
                                          item.produto.id,
                                          item.quantidade - item.produto.passo,
                                        )
                                      }
                                      className="min-h-11 min-w-11 shrink-0 rounded-lg border border-slate-500 text-lg font-semibold text-slate-100 enabled:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      −
                                    </button>
                                    <label
                                      htmlFor={`quantidade-${item.produto.id}`}
                                      className="sr-only"
                                    >
                                      Quantidade de {item.produto.nome}
                                    </label>
                                    <input
                                      id={`quantidade-${item.produto.id}`}
                                      type="number"
                                      min="0"
                                      max={QUANTIDADE_MAXIMA}
                                      step={item.produto.passo}
                                      value={item.quantidade}
                                      onChange={(evento) =>
                                        alterarQuantidade(
                                          item.produto.id,
                                          evento.currentTarget.valueAsNumber,
                                        )
                                      }
                                      className="min-h-11 min-w-0 w-full flex-1 rounded-lg border border-slate-500 bg-[#0F172A] px-2 text-center font-semibold text-slate-100 outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30"
                                    />
                                    <button
                                      type="button"
                                      aria-label={`Aumentar quantidade de ${item.produto.nome}, ${nome}`}
                                      disabled={
                                        item.quantidade >= QUANTIDADE_MAXIMA
                                      }
                                      onClick={() =>
                                        alterarPorPasso(
                                          item.produto.id,
                                          item.quantidade + item.produto.passo,
                                        )
                                      }
                                      className="min-h-11 min-w-11 shrink-0 rounded-lg border border-slate-500 text-lg font-semibold text-slate-100 enabled:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      +
                                    </button>
                                  </div>
                                  <p className="mt-1 text-xs text-slate-300">
                                    aprox.{' '}
                                    {formatarQuantidade(
                                      item.quantidade * item.produto.rendimento,
                                    )}{' '}
                                    porções
                                  </p>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-slate-300">Preço unitário</p>
                                  <p className="mt-1 break-words font-semibold">
                                    {formatarMoeda(item.produto.preco)}
                                  </p>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-slate-300">Subtotal</p>
                                  <p className="mt-1 break-words font-semibold">
                                    {formatarMoeda(item.subtotal)}
                                  </p>
                                </div>
                              </div>
                            </article>
                          </li>
                        ))}
                      </ul>
                      )}
                    </section>
                  )
                })}
              </div>

              <details className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-5">
                <summary className="min-h-11 cursor-pointer font-semibold text-slate-100 outline-none focus:underline">
                  Como calculamos
                </summary>
                <div className="mt-3 space-y-2 text-sm text-slate-300">
                  <p>
                    Cada criança conta como 60% de um adulto. Adicionamos uma
                    margem de segurança de 8%.
                  </p>
                  <p>
                    Eventos mais longos consomem mais, e os resultados são
                    arredondados para o que a padaria vende, como meio cento.
                  </p>
                  <p className="font-semibold text-slate-100">
                    Estimativa. Ajuste conforme o perfil dos seus convidados.
                  </p>
                </div>
              </details>

              {resultadoVazio(resultado) ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="mt-6 rounded-2xl border border-slate-700 bg-[#1E293B] p-5 text-slate-300"
                >
                  <p className="font-semibold text-slate-100">
                    Ainda não há um resultado para mostrar.
                  </p>
                  <p className="mt-2">
                    Selecione ao menos um produto ou restaure a sugestão para
                    gerar as quantidades do evento.
                  </p>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-[#38BDF8]/50 bg-[#1E293B] p-6 text-right">
                  <p className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                    Total geral
                  </p>
                  <p className="mt-1 text-3xl font-bold text-[#38BDF8]">
                    {formatarMoeda(resultado.total)}
                  </p>
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                {erroEnvio && (
                  <p role="alert" className="basis-full text-sm text-red-300">
                    {erroEnvio}
                  </p>
                )}
                {sugestao &&
                  resultado.itens.some(
                    (item) =>
                      item.quantidade !==
                      sugestao.itens.find(
                        (sugerido) =>
                          sugerido.produto.id === item.produto.id,
                      )?.quantidade,
                  ) && (
                    <button
                      type="button"
                      onClick={restaurarSugestao}
                      className="min-h-12 rounded-xl bg-[#38BDF8] px-6 font-bold text-slate-950 transition hover:bg-sky-300"
                    >
                      Restaurar sugestão
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => void salvarPedido()}
                  disabled={salvando || resultadoVazio(resultado)}
                  className="min-h-12 rounded-xl bg-[#38BDF8] px-6 font-bold text-slate-950 transition enabled:hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {salvando ? 'Salvando...' : 'Salvar pedido'}
                </button>
                <button
                  type="button"
                  onClick={refazerCalculo}
                  className="min-h-12 rounded-xl border border-slate-500 px-6 font-semibold text-slate-100 transition hover:bg-slate-700"
                >
                  Refazer cálculo
                </button>
              </div>
            </section>
          ) : (
            <>
              <div
                aria-label={`Etapa ${formulario.etapa} de 4`}
                role="progressbar"
                aria-valuemin={1}
                aria-valuemax={4}
                aria-valuenow={formulario.etapa}
                className="mb-6 grid grid-cols-4 gap-2"
              >
                {[1, 2, 3, 4].map((etapa) => (
                  <div
                    key={etapa}
                    aria-current={formulario.etapa === etapa ? 'step' : undefined}
                    className={`h-1.5 rounded-full ${
                      formulario.etapa >= etapa
                        ? 'bg-[#38BDF8]'
                        : 'bg-slate-700'
                    }`}
                  />
                ))}
              </div>

              <form
                noValidate
                className="rounded-2xl border border-slate-700 bg-[#1E293B] p-5 shadow-xl sm:p-8"
              >
                {formulario.etapa === 4 && (
                  <div className="mb-6">
                    <h2
                      ref={tituloFormularioRef}
                      tabIndex={-1}
                      className="text-xl font-semibold"
                    >
                      Revise seu evento
                    </h2>
                    <p className="mt-2 text-slate-300">
                      Confira os dados informados e selecione Calcular para ver
                      a sugestão de produtos e quantidades.
                    </p>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="nome"
                          className="block text-sm font-medium text-slate-200"
                        >
                          Nome
                        </label>
                        <input
                          id="nome"
                          name="nome"
                          type="text"
                          autoComplete="name"
                          value={formulario.dados.nome}
                          onChange={(evento) =>
                            atualizarCampo('nome', evento.target.value)
                          }
                          aria-invalid={Boolean(formulario.erros.nome)}
                          aria-describedby={
                            formulario.erros.nome ? 'nome-erro' : undefined
                          }
                          className={classesCampo}
                        />
                        {formulario.erros.nome && (
                          <p id="nome-erro" className="mt-2 text-sm text-red-300">
                            {formulario.erros.nome}
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor="contato"
                          className="block text-sm font-medium text-slate-200"
                        >
                          Contato
                        </label>
                        <input
                          id="contato"
                          name="contato"
                          type="text"
                          autoComplete="tel"
                          value={formulario.dados.contato}
                          onChange={(evento) =>
                            atualizarCampo('contato', evento.target.value)
                          }
                          aria-invalid={Boolean(formulario.erros.contato)}
                          aria-describedby={
                            formulario.erros.contato
                              ? 'contato-erro'
                              : undefined
                          }
                          className={classesCampo}
                        />
                        {formulario.erros.contato && (
                          <p
                            id="contato-erro"
                            className="mt-2 text-sm text-red-300"
                          >
                            {formulario.erros.contato}
                          </p>
                        )}
                      </div>
                    </div>
                    {controlesLeitura(
                      textoTelaFormulario,
                      'Ouvir esta tela',
                    )}
                  </div>
                )}
                {formulario.etapa === 1 && (
                  <div className="space-y-6">
                    <h2
                      ref={tituloFormularioRef}
                      tabIndex={-1}
                      className="text-xl font-semibold"
                    >
                      Sobre o evento
                    </h2>
                    {controlesLeitura(
                      textoTelaFormulario,
                      'Ouvir esta tela',
                    )}
                    <div>
                      <label
                        htmlFor="tipo_evento"
                        className="block text-sm font-medium text-slate-200"
                      >
                        Tipo de evento
                      </label>
                      <select
                        id="tipo_evento"
                        name="tipo_evento"
                        value={formulario.dados.tipo_evento}
                        onChange={(evento) =>
                          atualizarCampo('tipo_evento', evento.target.value)
                        }
                        aria-invalid={Boolean(formulario.erros.tipo_evento)}
                        aria-describedby={
                          formulario.erros.tipo_evento
                            ? 'tipo_evento-erro'
                            : undefined
                        }
                        className={classesCampo}
                      >
                        <option value="">Selecione uma opção</option>
                        {tiposEvento.map((tipoEvento) => (
                          <option key={tipoEvento} value={tipoEvento}>
                            {rotuloDoEvento(tipoEvento)}
                          </option>
                        ))}
                      </select>
                      {tiposEvento.length === 0 && (
                        <p className="mt-2 text-sm text-slate-400">
                          Esta padaria ainda não cadastrou tipos de evento.
                        </p>
                      )}
                      {formulario.erros.tipo_evento && (
                        <p
                          id="tipo_evento-erro"
                          className="mt-2 text-sm text-red-300"
                        >
                          {formulario.erros.tipo_evento}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="duracao_horas"
                        className="block text-sm font-medium text-slate-200"
                      >
                        Duração em horas
                      </label>
                      <input
                        id="duracao_horas"
                        name="duracao_horas"
                        type="number"
                        min="1"
                        max="12"
                        step="any"
                        inputMode="decimal"
                        value={formulario.dados.duracao_horas}
                        onChange={(evento) =>
                          atualizarCampo('duracao_horas', evento.target.value)
                        }
                        aria-invalid={Boolean(formulario.erros.duracao_horas)}
                        aria-describedby={
                          formulario.erros.duracao_horas
                            ? 'duracao_horas-erro'
                            : undefined
                        }
                        className={classesCampo}
                      />
                      {formulario.erros.duracao_horas && (
                        <p
                          id="duracao_horas-erro"
                          className="mt-2 text-sm text-red-300"
                        >
                          {formulario.erros.duracao_horas}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {formulario.etapa === 2 && (
                  <div className="space-y-6">
                    <h2
                      ref={tituloFormularioRef}
                      tabIndex={-1}
                      className="text-xl font-semibold"
                    >
                      Sobre os convidados
                    </h2>
                    {controlesLeitura(
                      textoTelaFormulario,
                      'Ouvir esta tela',
                    )}
                    <div>
                      <label
                        htmlFor="adultos"
                        className="block text-sm font-medium text-slate-200"
                      >
                        Número de adultos
                      </label>
                      <input
                        id="adultos"
                        name="adultos"
                        type="number"
                        min="0"
                        step="1"
                        inputMode="numeric"
                        value={formulario.dados.adultos}
                        onChange={(evento) =>
                          atualizarCampo('adultos', evento.target.value)
                        }
                        aria-invalid={Boolean(formulario.erros.adultos)}
                        aria-describedby={
                          formulario.erros.adultos ? 'adultos-erro' : undefined
                        }
                        className={classesCampo}
                      />
                      {formulario.erros.adultos && (
                        <p
                          id="adultos-erro"
                          className="mt-2 text-sm text-red-300"
                        >
                          {formulario.erros.adultos}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="criancas"
                        className="block text-sm font-medium text-slate-200"
                      >
                        Número de crianças
                      </label>
                      <input
                        id="criancas"
                        name="criancas"
                        type="number"
                        min="0"
                        step="1"
                        inputMode="numeric"
                        value={formulario.dados.criancas}
                        onChange={(evento) =>
                          atualizarCampo('criancas', evento.target.value)
                        }
                        aria-invalid={Boolean(formulario.erros.criancas)}
                        aria-describedby={
                          formulario.erros.criancas ? 'criancas-erro' : undefined
                        }
                        className={classesCampo}
                      />
                      {formulario.erros.criancas && (
                        <p
                          id="criancas-erro"
                          className="mt-2 text-sm text-red-300"
                        >
                          {formulario.erros.criancas}
                        </p>
                      )}
                    </div>

                    <fieldset>
                      <legend className="text-sm font-medium text-slate-200">
                        Haverá refeição?
                      </legend>
                      <div className="mt-3 flex gap-3">
                        {[
                          { label: 'Sim', valor: true },
                          { label: 'Não', valor: false },
                        ].map((opcao) => (
                          <label
                            key={opcao.label}
                            className={`flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 ${
                              formulario.dados.com_refeicao === opcao.valor
                                ? 'border-[#38BDF8] bg-sky-400/10 text-[#38BDF8]'
                                : 'border-slate-600 text-slate-200'
                            }`}
                          >
                            <input
                              type="radio"
                              name="com_refeicao"
                              value={String(opcao.valor)}
                              checked={
                                formulario.dados.com_refeicao === opcao.valor
                              }
                              onChange={() =>
                                atualizarCampo('com_refeicao', opcao.valor)
                              }
                              className="accent-[#38BDF8]"
                            />
                            {opcao.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                )}

                {formulario.etapa === 3 && (
                  <div className="space-y-6">
                    <h2
                      ref={tituloFormularioRef}
                      tabIndex={-1}
                      className="text-xl font-semibold"
                    >
                      O que você quer incluir?
                    </h2>
                    {controlesLeitura(
                      textoTelaFormulario,
                      'Ouvir esta tela',
                    )}
                    <p className="text-sm text-slate-300">
                      Escolha as categorias e marque ao menos um produto em
                      cada categoria incluída.
                    </p>
                    <fieldset
                      aria-describedby={
                        formulario.erros.selecao ? 'selecao-erro' : undefined
                      }
                      className="space-y-4"
                    >
                      <legend className="sr-only">
                        Categorias e produtos para incluir no cálculo
                      </legend>
                      {categoriasResultado.map(({ categoria, nome }) => {
                        const produtosDaCategoria = produtosAtivos.filter(
                          (produto) => produto.categoria === categoria,
                        )
                        const incluida =
                          formulario.dados.selecao.categoriasAtivas[categoria]

                        return (
                          <fieldset
                            key={categoria}
                            className="rounded-xl border border-slate-600 p-4"
                          >
                            <legend className="px-1 font-semibold">
                              {nome}
                            </legend>
                            <button
                              type="button"
                              aria-label={`Incluir categoria ${nome}`}
                              aria-pressed={incluida}
                              onClick={() => alternarCategoria(categoria)}
                              className={`min-h-11 rounded-lg border px-4 font-medium ${
                                incluida
                                  ? 'border-[#38BDF8] bg-sky-400/10 text-[#38BDF8]'
                                  : 'border-slate-500 text-slate-200'
                              }`}
                            >
                              {incluida ? 'Incluída' : 'Não incluída'}
                            </button>
                            {incluida && (
                              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                {produtosDaCategoria.length > 0 ? (
                                  produtosDaCategoria.map((produto) => {
                                    const selecionado =
                                      formulario.dados.selecao.produtoIds.includes(
                                        produto.id,
                                      )
                                    return (
                                      <button
                                        key={produto.id}
                                        type="button"
                                        aria-pressed={selecionado}
                                        onClick={() =>
                                          alternarProduto(
                                            converterProdutoCalculo(produto),
                                          )
                                        }
                                        className={`flex min-h-12 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left ${
                                          selecionado
                                            ? 'border-[#38BDF8] bg-sky-400/10 text-slate-100'
                                            : 'border-slate-600 text-slate-300'
                                        }`}
                                      >
                                        <span className="min-w-0 break-words">
                                          {produto.nome}
                                        </span>
                                        <span className="shrink-0 font-semibold">
                                          {formatarMoeda(produto.preco)}
                                        </span>
                                      </button>
                                    )
                                  })
                                ) : (
                                  <p className="text-sm text-slate-400">
                                    Nenhum produto ativo nesta categoria.
                                  </p>
                                )}
                              </div>
                            )}
                          </fieldset>
                        )
                      })}
                      {formulario.erros.selecao && (
                        <p
                          id="selecao-erro"
                          role="alert"
                          className="text-sm text-red-300"
                        >
                          {formulario.erros.selecao}
                        </p>
                      )}
                    </fieldset>
                  </div>
                )}

                <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                  {formulario.etapa > 1 ? (
                    <button
                      type="button"
                      onClick={voltar}
                      className="min-h-12 rounded-xl border border-slate-500 px-6 font-semibold text-slate-100 transition hover:bg-slate-700"
                    >
                      Voltar
                    </button>
                  ) : (
                    <span />
                  )}
                  {formulario.etapa < 4 ? (
                    <button
                      type="button"
                      onClick={continuar}
                      className="min-h-12 rounded-xl bg-[#38BDF8] px-6 font-bold text-slate-950 transition hover:bg-sky-300"
                    >
                      Continuar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={calcularOrcamento}
                      className="min-h-12 rounded-xl bg-[#38BDF8] px-6 font-bold text-slate-950 transition hover:bg-sky-300"
                    >
                      Calcular
                    </button>
                  )}
                </div>
              </form>
            </>
          )}
        </>
      )}
    </section>
  )
}
