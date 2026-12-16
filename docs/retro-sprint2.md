# Retrospectiva — Sprint 2

Meta da sprint: a padaria configura tudo sozinha e recebe orçamentos.

Este documento mistura fatos já conhecidos (preenchidos) com pontos que dependem de opinião ou da reunião com a padaria piloto, marcados com **[preencher]**.

## O que deu certo

- **Função `criar_orcamento` atômica, com total calculado no servidor.** O cliente envia só produto e quantidade; preço e total são calculados no banco, então ninguém consegue adulterar o valor do pedido pelo navegador.
- **Teste de isolamento em SQL puro com rollback.** Dá para provar que uma padaria não enxerga os dados da outra sem sujar o banco de verdade, porque o teste desfaz tudo no final.
- **Botão de WhatsApp com link `wa.me`.** Depois de salvar o pedido, o cliente envia para a padaria pelo WhatsApp com número normalizado e mensagem pronta (com protocolo e total estimado), sem precisar de API paga.
- **Colunas atualizáveis de `padarias` restritas a nome e whatsapp.** O dono só altera o que é dele de verdade; slug e demais campos ficam fora do alcance do painel, o que evita quebra de link e abuso.
- **Decisão de desativar em vez de excluir produtos.** Produto desativado some da página pública, mas o histórico de pedidos antigos continua íntegro e o produto pode voltar depois.
- [preencher] — o que mais funcionou bem na sua opinião?
- [preencher] — algo que a padaria piloto elogiou na reunião?

## O que não deu certo

- [preencher] — o que atrasou, quebrou ou precisou ser refeito?
- [preencher] — alguma história que ficou maior do que a estimativa?
- [preencher] — algum problema que só apareceu testando de verdade?
- [preencher] — o que a padaria piloto achou confuso ou não gostou?

## O que mudar

### Começar

- [preencher] — prática, ferramenta ou hábito novo para a Sprint 3.
- [preencher]

### Parar

- [preencher] — o que parar de fazer porque não valeu a pena.
- [preencher]

### Continuar

- Continuar calculando preço e total no servidor, nunca confiando no que vem do navegador.
- Continuar testando isolamento entre padarias em SQL com rollback a cada mudança de política.
- Continuar desativando em vez de excluir registros que fazem parte de histórico.
- [preencher] — o que mais vale manter?

## Riscos abertos

Estes riscos seguem abertos ao fim da Sprint 2 e entram no plano da Sprint 3:

- **LGPD:** a página de privacidade ainda está em rascunho e não existe exclusão de dados de clientes. Hoje o dono não consegue apagar um pedido e os dados de contato de quem pediu, se a pessoa solicitar.
- **Spam:** a proteção contra envios abusivos é só básica. Qualquer pessoa com o link pode salvar pedidos repetidos e sujar a caixa de pedidos da padaria.
- **Sem captcha:** não há captcha nem limite de envios no formulário público, o que deixa a porta aberta para robôs quando o link circular.
- **Fatores de consumo ainda estimados:** as regras de quantidade por adulto são estimativas iniciais, ainda não validadas com pedidos reais da padaria piloto. Quantidade errada gera orçamento errado e perda de confiança.
- [preencher] — algum risco novo percebido na reunião com a padaria?

## Decisões para a Sprint 3

- [preencher] — o que a reunião com a padaria mudou no plano?
- [preencher] — algum ajuste pedido que vira prioridade máxima?
