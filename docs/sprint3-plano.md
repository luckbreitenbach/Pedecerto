# Plano da Sprint 3

## Meta

**Produto estável, publicado e pronto para vender.**

Ao fim da sprint (dia 18), o Pedecerto deve estar no ar em domínio próprio, com a padaria piloto usando de verdade, e com o material mínimo para apresentar e vender para outras padarias: página de demonstração, orçamento imprimível/PDF e vídeo de demonstração.

O quadro de tarefas desta sprint está em `docs/sprint3-board.csv`.

## Histórias de usuário

### Dia 13 — Orçamento imprimível ou em PDF

Como cliente ou dona da padaria, quero imprimir ou salvar o orçamento em PDF, para guardar, compartilhar fora do WhatsApp ou entregar impresso.

**Critérios de aceite**

- Existe uma página `/orcamento/:id` com o orçamento completo (padaria, evento, itens, quantidades, total estimado e protocolo), ou a geração do PDF acontece no navegador a partir da tela de sucesso/detalhe do pedido.
- A versão impressa usa estilos de impressão: sem menus, sem botões, sem fundo escuro e com quebra de página limpa.
- O total exibido é o total calculado no servidor, igual ao do pedido salvo.
- A página não expõe dados de outra padaria nem permite listar orçamentos de terceiros.
- Funciona no celular (compartilhar/salvar) e no computador (imprimir).

**Estimativa:** G

### Dia 14 — Pacotes básico, intermediário e premium no resultado

Como cliente, quero ver três opções de pacote no resultado (básico, intermediário e premium), para escolher o nível da festa sem montar item por item.

**Critérios de aceite**

- O resultado mostra os três pacotes lado a lado (ou empilhados no celular), cada um com itens, quantidades e total estimado.
- Os pacotes são montados a partir das regras de consumo e do catálogo ativo da padaria, sem preço inventado no navegador.
- Escolher um pacote preenche a seleção de itens e permite ajustar quantidades depois, como hoje.
- O pedido salvo registra os itens finais escolhidos, e o total continua calculado no servidor.
- Se a padaria tiver poucos produtos, os pacotes degradam com elegância (sem pacote vazio ou duplicado).

**Estimativa:** G

### Dia 15 — Página /demo pública, QR Code e link copiável

Como dona da padaria ou vendedor do Pedecerto, quero uma página de demonstração pública e o link da minha padaria fácil de compartilhar, para mostrar o produto sem precisar criar conta.

**Critérios de aceite**

- Existe uma página `/demo` pública, sem login, que mostra a calculadora funcionando com dados de exemplo e deixa claro que é uma demonstração.
- No painel, a padaria vê o link público dela (`/<slug-da-padaria>`) com botão de copiar.
- No painel, a padaria vê o QR Code do link público, pronto para baixar/imprimir e colar no balcão.
- O QR Code aponta para o domínio de produção, não para endereço de teste.
- A demo não salva pedidos de verdade nem mistura dados com os da padaria piloto.

**Estimativa:** M

### Dia 16 — LGPD, proteção contra spam e polimento

Como dona da padaria, quero estar em dia com a LGPD e não receber pedidos falsos, para usar o sistema com clientes reais sem risco.

**Critérios de aceite**

- Página de privacidade revisada e publicada, explicando quais dados são coletados (nome, contato, pedido), para quê e por quanto tempo.
- O dono consegue excluir um pedido e os dados do cliente pelo painel, com confirmação antes de apagar.
- A exclusão remove o pedido e seus itens de verdade, sem quebrar pedidos de outras padarias.
- Existe captcha ou limite de envios no formulário público, sem atrapalhar o cliente legítimo no celular.
- Polimento de acessibilidade e responsividade: telas principais navegáveis por teclado, sem violações sérias/críticas do axe e sem quebra de layout em 360 px.

**Estimativa:** G

### Buffer — entre os dias 16 e 17

**Buffer explícito:** o restante do dia 16 e o começo do dia 17 são reservados para imprevistos dos dias 13–16 (correções, ajustes pedidos pela padaria piloto, retrabalho de LGPD/captcha). Nada novo entra aqui; se o buffer não for usado, ele vira adiantamento do deploy do dia 17, não história nova.

### Dia 17 — Deploy final, domínio e verificações em produção

Como dona da padaria, quero o sistema publicado no domínio final, rápido e acessível, para divulgar o link e o QR Code sem medo.

**Critérios de aceite**

- Deploy final no Netlify a partir da `main`, com variáveis de ambiente de produção configuradas.
- Domínio próprio apontando para o site, com HTTPS funcionando.
- Links públicos, QR Code e mensagem de WhatsApp usando o domínio final.
- Lighthouse rodado em produção nas telas principais, com resultado registrado (performance, acessibilidade, boas práticas e SEO).
- Teste com leitor de tela no fluxo do cliente (calcular, ajustar, salvar pedido) e nas telas principais do painel, com problemas encontrados corrigidos ou registrados.
- Fluxo completo conferido em produção: cliente calcula, salva, envia pelo WhatsApp e o pedido aparece no painel.

**Estimativa:** M

### Dia 18 — Teste final com a padaria e fechamento

Como equipe do Pedecerto, queremos validar o produto publicado com a padaria piloto e fechar a sprint com material de venda pronto.

**Critérios de aceite**

- Teste final com a padaria piloto no endereço de produção, seguindo o roteiro de feedback (cliente final e dono da padaria).
- Ajustes urgentes do teste final corrigidos ou registrados com prioridade e prazo.
- README atualizado: o que é o produto, como rodar, como testar (unitários e e2e) e onde está publicado.
- Vídeo de demonstração gravado mostrando o fluxo do cliente e o painel, pronto para enviar a padarias interessadas.
- Fechamento da sprint: quadro atualizado, retrospectiva registrada e lista do que fica para depois.

**Estimativa:** M

## Regra de corte

Se o tempo apertar, cortar nesta ordem:

1. **Pacotes premium** (dia 14): primeiro simplificar para básico e intermediário; se ainda apertar, cortar os pacotes e manter a seleção de itens atual.
2. **PDF** (dia 13): manter só a página imprimível com estilos de impressão, sem geração de PDF no navegador; se ainda apertar, cortar.

**Nunca cortar:** o fluxo do cliente (calcular, ajustar, salvar pedido), o painel da padaria e o envio pelo WhatsApp. São o coração do produto; sem eles não há o que vender.

## Riscos

- **LGPD e exclusão de dados:** mexer em exclusão de pedido e dados do cliente toca em políticas e integridade do banco; testar isolamento entre padarias de novo depois da mudança.
- **Captcha ou limite de envios:** proteção mal calibrada pode bloquear cliente legítimo no celular e matar a conversão; testar com a padaria antes de divulgar.
- **Fatores de consumo estimados:** se a padaria piloto disser que as quantidades estão longe da realidade, ajustar as regras vira prioridade e pode consumir o buffer.
- **Deploy e domínio:** propagação de DNS e HTTPS podem demorar; começar o dia 17 cedo e não deixar o domínio para o fim do dia.
- **Escopo dos pacotes:** básico/intermediário/premium pode crescer (regras novas, telas novas); segurar no critério de aceite e aplicar a regra de corte sem dó.
- **Dependência da agenda da padaria:** o teste final do dia 18 depende da disponibilidade da piloto; agendar com antecedência e ter um plano B de validação interna.

## Definition of Done

Uma história só está pronta quando:

- [ ] Critérios de aceite conferidos um a um, no celular (360 px) e no desktop.
- [ ] Testes unitários passando (`npm test`) e, quando a história toca no fluxo, e2e passando (`npm run e2e`).
- [ ] Build e lint sem erros (`npm run build`, `npm run lint`).
- [ ] Sem violações sérias ou críticas de acessibilidade nas telas alteradas.
- [ ] Nenhum preço ou total confiado ao navegador: total sempre calculado no servidor.
- [ ] Isolamento entre padarias preservado (uma padaria não vê nem altera dados da outra).
- [ ] Publicado na `main` e conferido no endereço de produção quando já houver deploy.
- [ ] Documentação atualizada quando a história muda comportamento visível (README ou docs).
