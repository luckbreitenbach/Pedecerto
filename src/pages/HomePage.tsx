export function HomePage() {
  return (
    <section className="rounded-2xl border border-slate-700 bg-[#1E293B] p-6 shadow-xl sm:p-10">
      <p className="text-sm font-semibold uppercase tracking-wide text-[#38BDF8]">
        Padaria Calc
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
        Bem-vindo!
      </h1>
      <p className="mt-4 max-w-xl leading-7 text-slate-300">
        Acesse o link da sua padaria para começar a montar um orçamento para o
        seu evento.
      </p>
      <a
        href="/ficticia"
        className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-[#38BDF8] px-5 font-semibold text-slate-950"
      >
        Abrir padaria fictícia para demonstração
      </a>
    </section>
  )
}
