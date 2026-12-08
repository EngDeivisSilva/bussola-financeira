# Bússola Financeira

OBJETIVO E CONTEXTO

Crie uma aplicação web chamada Bússola Financeira, com a frase de ação “Trilhe o caminho do seu dinheiro.” O aplicativo deve ter um chat para consultar contas, saldos e transações e entender movimentações em linguagem simples. É uma demonstração educacional de IA, MCP e APIs financeiras.

Todos os registros bancários da demonstração são fictícios e vêm da Plaid Sandbox. A instituição retornada pela API foi First Platypus Bank, institution_id ins_109508. Identifique corretamente a instituição e a origem dos dados.

No Codex, consultamos a documentação da Pluggy e os endpoints /accounts/get e /transactions/get da Plaid Sandbox. A consulta retornou 14 contas e 48 transações entre 03/09/2026 e 01/12/2026. As 48 estavam confirmadas e não havia transações pendentes. A Pluggy foi usada como fonte de documentação; a Plaid forneceu os dados financeiros de teste.

Os MCPs configurados no Codex não estarão automaticamente conectados à aplicação web. Nesta etapa, não conecte APIs e não peça credenciais. Uma integração futura precisará de um backend próprio, com as credenciais protegidas no servidor.

IDENTIDADE E EXPERIÊNCIA

Marca: Bússola Financeira.
Frase de ação: “Trilhe o caminho do seu dinheiro.”
Nome do assistente: Bússola.
Idioma: português brasileiro.
Público: pessoas que usam um app bancário digital e querem entender suas finanças sem precisar decifrar extratos.
Personalidade: uma guia clara, confiável e acolhedora, que ajuda a interpretar os dados sem julgamentos ou promessas.
Tom: direto, simples, gentil e sem jargão financeiro. Não se apresente como consultora de investimentos.

Estilo visual: banco digital simples, acolhedor e confiável. Use verde profundo como cor principal, branco e cinza claro como base e pequenos detalhes em âmbar para sugerir orientação e movimento. Use referências sutis a bússolas e caminhos, sem encher a tela de elementos decorativos. Use o monograma “B”, texto escuro de fácil leitura, bom espaçamento e componentes responsivos para desktop e celular.

Crie um aplicativo com foco em conversa, não uma landing page. Mantenha visível a indicação “Demonstração · Dados fictícios”. A interface deve funcionar em desktop e celular.

SAUDAÇÃO INICIAL

“Olá! Sou a Bússola. O que você quer entender sobre suas finanças?”

Sugestões clicáveis:
- Mostrar minhas contas
- Consultar meus saldos
- Ver minhas últimas transações
- Quanto gastei com alimentação?
- Resumir minhas movimentações

O chat deve ter um campo de mensagem fixo, botão de envio, estado de carregamento, erros compreensíveis e histórico de conversas. Enter envia a mensagem; Shift+Enter quebra a linha. As sugestões devem enviar pedidos de verdade e gerar respostas com base nos dados disponíveis. As respostas podem incluir cartões, tabelas e gráficos simples dentro da conversa, sempre legíveis em telas pequenas.

O QUE A INTERFACE DEVE FAZER

1. Listar contas, tipos e moedas.
2. Mostrar saldo atual e disponível por conta.
3. Separar dinheiro disponível, dívidas e limites de crédito.
4. Listar transações por período e conta.
5. Mostrar as cinco transações mais recentes.
6. Resumir movimentações por categoria somente quando a categoria estiver presente nos dados.
7. Responder apenas com base nos registros disponíveis.
8. Permitir iniciar uma nova conversa e consultar o histórico.

Não incluir pagamentos, transferências, contratação de crédito ou operações bancárias de escrita.

REGRAS DOS DADOS E DAS RESPOSTAS

Preserve a moeda recebida. Para USD, use uma formatação como “US$ 110,00”. Não converta para reais sem implementar e declarar uma conversão explícita.

Na Plaid, valores positivos de transação são saídas e valores negativos são entradas. Separe transações pendentes das confirmadas nos totais. Não trate toda transferência como consumo. Saldo devedor não é dinheiro disponível. Limites de crédito devem aparecer separados de dinheiro disponível. Exiba campos ausentes como “Não informado”.

Informe o período e a quantidade de registros usados em cada resumo. Não invente transações, categorias, recorrências ou conclusões. Não deduza a categoria de uma compra apenas pelo nome do estabelecimento. Se a pergunta não puder ser respondida com os dados disponíveis, explique a limitação e sugira perguntas que os dados possam responder.

Não simule atualização em tempo real.

ETAPA 1 — FRONTEND DEMONSTRÁVEL

Entregue primeiro uma interface funcional com dados locais fictícios, sem credenciais, sem chamadas externas e sem conexão com APIs. Mostre “Modo demonstração” e a data de referência 01/12/2026.

A amostra local desta interface tem seis contas e 48 transações. Os saldos são dados fictícios e históricos, consultados em 01/12/2026; valores não informados pela Plaid permanecem nulos. Calcule saldos, totais e respostas somente com base nesses registros locais. Não afirme que a amostra contém todas as 14 contas ou as 48 transações da consulta completa.

Contas da amostra:
- Plaid Checking — corrente; saldo atual US$ 110,00; disponível US$ 100,00.
- Plaid Saving — poupança; saldo atual US$ 210,00; disponível US$ 200,00.
- Plaid Credit Card — cartão de crédito; dívida US$ 410,00; disponível Não informado; limite US$ 2.000,00.
- Plaid Business Credit Card — cartão de crédito; dívida US$ 5.020,00; crédito disponível US$ 4.980,00; limite US$ 10.000,00.
- Plaid Money Market — depository / money market; saldo atual US$ 43.200,00; disponível US$ 43.200,00; limite não informado; USD.
- Plaid CD — depository / cd; saldo atual US$ 1.000,00; disponível e limite não informados; USD.

Cinco transações recentes da amostra:
- 25/11/2026 — United Airlines — US$ +500,00 — Plaid Credit Card — confirmada.
- 23/11/2026 — Uber — US$ +6,33 — Plaid Checking — confirmada.
- 20/11/2026 — Tectra Inc — US$ +500,00 — Plaid Credit Card — confirmada.
- 19/11/2026 — AUTOMATIC PAYMENT - THANK — US$ +2.078,50 — Plaid Credit Card — confirmada.
- 19/11/2026 — KFC — US$ +500,00 — Plaid Credit Card — confirmada.

Os valores positivos são saídas conforme o padrão da Plaid. A soma dessas cinco transações é US$ 4.084,83 em saídas confirmadas. Não há transações pendentes nesta amostra.

A categoria não está incluída nos dados fornecidos para esta pequena amostra. Portanto, se a pessoa perguntar “Quanto gastei com alimentação?”, explique que não há categoria disponível para calcular esse valor; não classifique KFC ou qualquer outro estabelecimento por conta própria.

As seis contas e as 48 transações são uma amostra local. Os saldos são fictícios e históricos (consulta de 01/12/2026); campos não fornecidos permanecem nulos. Não apresente essa base como o conjunto completo de 14 contas e 48 transações consultadas no Codex.

Não inclua credenciais, tokens ou números completos de conta no frontend, no código versionado ou em capturas de tela.

Antes de implementar, confirme que entendeu a identidade, a amostra local e os limites desta Etapa 1. Em seguida, construa a interface.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d8a3c230-b0d6-4d88-8303-fb5d12e33386).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
