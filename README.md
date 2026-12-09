# Bússola Financeira

**Trilhe o caminho do seu dinheiro.**

O Bússola Financeira é um aplicativo web demonstrativo de um assistente financeiro conversacional. Seu objetivo é facilitar a consulta e a compreensão de informações financeiras por meio de perguntas em linguagem natural, apresentando dados de contas, saldos, transações, históricos e gráficos.

O projeto foi desenvolvido com foco educacional, explorando o uso de APIs financeiras, servidores MCP, integração com serviços externos e processamento de perguntas e respostas contextualizadas.

> **Aviso:** o aplicativo utiliza exclusivamente dados fictícios e ambientes Sandbox. Não realiza movimentações financeiras reais.

## 1. Visão geral do projeto

O aplicativo possui duas áreas principais:

- **Demonstração:** utiliza uma amostra local de dados fictícios originalmente obtidos da Plaid Sandbox.
- **Conexões:** permite conectar uma instituição financeira de teste por meio da integração com a Pluggy Sandbox.

As duas áreas possuem históricos de conversas e visualizações independentes. Os dados e contextos de uma área não são misturados com os da outra.

O assistente, denominado Bússola, permite consultar informações financeiras e apresentar respostas contextualizadas, evitando exibir dados que não foram solicitados.

## 2. Origem dos dados e funcionamento

### 2.1 Demonstração — Plaid Sandbox

A primeira etapa do projeto utilizou a Plaid Sandbox para obter dados financeiros fictícios.

Durante a exploração da API, foram realizadas consultas aos endpoints:

- `POST /accounts/get`
- `POST /transactions/get`

A consulta original retornou 14 contas e 48 transações, no período de 03/09/2026 a 01/12/2026. Todas as transações retornadas estavam confirmadas, sem registros pendentes.

Para a demonstração no aplicativo, foi selecionado um recorte de seis contas e 48 transações. Portanto, a base local não representa a totalidade das 14 contas consultadas originalmente.

Os dados foram armazenados no projeto e são processados localmente, sem uma nova chamada à API Plaid durante a utilização dessa área.

**Principais arquivos:**

- `src/lib/bussola-data.ts`
- `src/lib/bussola-engine.ts`
- `src/components/bussola/PlaidDashboard.tsx`

**Imagem 1 — Verificação da disponibilidade do Plaid MCP e consulta à documentação dos endpoints de contas e transações pelo Codex.**

<img width="675" height="413" alt="image" src="https://github.com/user-attachments/assets/709d023b-6e68-4826-81d0-6c6453aa0a66" />

**Imagem 2 — Consulta realizada à Plaid Sandbox, demonstrando o retorno das contas e transações.**

<img width="504" height="401" alt="image" src="https://github.com/user-attachments/assets/be511aa2-7fe9-48ab-9d68-257b748f2c7f" />
<img width="696" height="386" alt="image" src="https://github.com/user-attachments/assets/c99dd053-137b-43b0-86c0-07cf06adf150" />
<img width="699" height="391" alt="image" src="https://github.com/user-attachments/assets/e48e7d00-7903-4ca1-b2a3-681d29776731" />
<img width="687" height="451" alt="image" src="https://github.com/user-attachments/assets/d94e2d0d-76f2-483a-8cbe-cf9458e44280" />
<img width="666" height="289" alt="image" src="https://github.com/user-attachments/assets/de91622c-2a41-4e70-aaa9-bd3c886e3f32" />

**Imagem 3 — Interface da área Demonstração, apresentando os dados financeiros e a interação com a Bússola.**

<img width="1361" height="597" alt="image" src="https://github.com/user-attachments/assets/a75b0545-f2c4-457c-9ce7-60c4e62aa3ab" />

### 2.2 Conexões — Pluggy Sandbox

A segunda área utiliza uma integração direta com a API da Pluggy Sandbox.

Diferentemente da demonstração, os dados dessa área não são uma amostra local da Plaid. As informações são obtidas por meio da conexão de teste realizada pelo aplicativo.

O fluxo ocorre pelo backend, que gerencia a autenticação com a Pluggy, a obtenção das credenciais temporárias necessárias e as consultas aos dados financeiros.

O usuário pode interagir com a Bússola para consultar informações disponibilizadas pela conexão, incluindo contas e transações.

**Principais arquivos:**

- `src/lib/pluggy.server.ts`
- `src/lib/pluggy.functions.ts`
- `src/lib/pluggy-engine.ts`
- `src/lib/pluggy.ts`
- `src/components/bussola/PluggyDashboard.tsx`
- `src/components/bussola/PluggyChatPanel.tsx`

**Imagem 4 — Interface da área Conexões, demonstrando a integração com a Pluggy Sandbox.**

<img width="1374" height="774" alt="image" src="https://github.com/user-attachments/assets/b97de055-6cf7-4ac3-9584-aad026a75b0f" />

**Imagem 5 — Exemplo de consulta financeira realizada pela Bússola utilizando os dados da conexão Pluggy.**

<img width="1367" height="604" alt="image" src="https://github.com/user-attachments/assets/816bde77-d77b-440f-a0ee-3619a92cfb2e" />

## 3. Utilização dos servidores MCP

Os servidores MCP foram utilizados durante o desenvolvimento para explorar as documentações e os recursos das plataformas financeiras.

É importante distinguir o uso dos MCPs da integração implementada no aplicativo: os servidores MCP auxiliaram o desenvolvimento, mas não são responsáveis pela comunicação financeira em tempo de execução do Bússola.

### 3.1 Plaid MCP

O servidor MCP da Plaid foi utilizado para:

- Consultar a documentação da API.
- Entender o funcionamento de Items, contas e transações.
- Criar um Item na Plaid Sandbox.
- Consultar contas e transações por meio dos endpoints da API.
- Obter os dados utilizados na construção da amostra local da demonstração.

Configuração utilizada no Codex:

```toml
[mcp_servers.plaid]
command = "uvx"
args = ["mcp-server-plaid"]
enabled = true

[mcp_servers.plaid.env]
PLAID_CLIENT_ID = "<PLAID_CLIENT_ID>"
PLAID_SECRET = "<PLAID_SECRET>"
```

As credenciais são configuradas localmente e não devem ser publicadas no repositório.

**Imagem 6 — Servidor MCP da Plaid configurado no Codex.**

<img width="682" height="682" alt="06" src="https://github.com/user-attachments/assets/95e63cd0-d6fa-4dc1-8822-ad2fdb74e43c" />

### 3.2 Pluggy MCP

O servidor MCP da Pluggy foi utilizado exclusivamente para consultar a documentação técnica da plataforma.

Durante essa etapa foram explorados:

- Endpoints relacionados a transações.
- Métodos HTTP disponíveis.
- Consulta de transações por identificador.
- Parâmetros de consulta.
- Paginação por cursor.
- Conceitos de Item, conta e transação.

A consulta documental foi realizada sem autenticação adicional, utilizando o servidor remoto:

```toml
[mcp_servers.pluggy]
enabled = true
url = "https://mcp.pluggy.ai/mcp"
```

Não foram realizadas consultas bancárias ou operações de escrita por meio desse MCP.

A integração financeira efetivamente utilizada pelo aplicativo foi desenvolvida separadamente, por meio do backend conectado à API Pluggy Sandbox.

**Documentação oficial:**

- [Plaid API](https://plaid.com/docs/)
- [Pluggy API](https://docs.pluggy.ai/)
- [Pluggy MCP](https://mcp.pluggy.ai/mcp)

**Imagem 7 — Consulta à documentação da Pluggy por meio do MCP no Codex.**

<img width="674" height="388" alt="image" src="https://github.com/user-attachments/assets/28662751-2fbb-400b-b3df-6459ef7d4284" />
<img width="670" height="292" alt="image" src="https://github.com/user-attachments/assets/e1654f2b-6bf0-41eb-a016-f788de14fcc9" />

**Imagem 8 — Exploração dos endpoints de transações e paginação da Pluggy.**

<img width="489" height="252" alt="image" src="https://github.com/user-attachments/assets/6a5ae2f9-818c-4a7f-b3ab-d523ed10f0a3" />
<img width="679" height="364" alt="image" src="https://github.com/user-attachments/assets/b0bb1691-69a8-4983-aaad-9ae461cf04df" />
<img width="677" height="477" alt="image" src="https://github.com/user-attachments/assets/90045737-0579-4432-b32e-7f5511e2ff20" />
<img width="671" height="259" alt="image" src="https://github.com/user-attachments/assets/ac6abf90-7bff-4905-b638-85ff372ae111" />

## 4. Especificação inicial enviada ao Lovable

O projeto começou com uma especificação para construir um aplicativo financeiro conversacional, com foco em simplicidade, clareza e utilização de dados fictícios.

Os principais requisitos definidos inicialmente foram:

1. Criar o Bússola Financeira, com a frase de ação “Trilhe o caminho do seu dinheiro”.
2. Desenvolver uma interface de chat em português brasileiro.
3. Permitir consultas sobre contas, saldos e transações.
4. Utilizar dados locais fictícios obtidos da Plaid Sandbox.
5. Apresentar respostas baseadas exclusivamente nos registros disponíveis.
6. Exibir saldos, dívidas e limites de crédito de forma separada.
7. Não inventar categorias, transações ou informações ausentes.
8. Disponibilizar perguntas rápidas e histórico de conversas.
9. Desenvolver uma interface responsiva para desktop e dispositivos móveis.
10. Não implementar pagamentos, transferências ou operações bancárias.

A primeira versão foi planejada para funcionar com dados locais, sem conexão externa ou credenciais no frontend.

### Evolução após a primeira implementação

Depois da construção inicial, foram realizadas melhorias na aplicação:

- **Autenticação:** criação de uma página de login, inexistente na versão inicial.
- **Integração Pluggy:** implementação da conexão com a Pluggy Sandbox pelo backend.
- **Históricos independentes:** separação das conversas entre Demonstração e Conexões.
- **Gráficos independentes:** inclusão de visualizações próprias para cada área.
- **Perguntas rápidas:** aprimoramento das sugestões de consultas.
- **Respostas contextualizadas:** ajuste do comportamento do assistente para responder ao que foi efetivamente solicitado, evitando apresentar informações desnecessárias.
- **Listagens expansíveis:** resultados extensos passaram a ser apresentados inicialmente de forma recolhida, permitindo sua expansão pelo usuário.
- **Interface responsiva e adaptativa:** implementação de layouts que se ajustam ao tamanho da tela, alterando a disposição e a apresentação de elementos visuais conforme o dispositivo. Em telas menores, determinados componentes são reorganizados ou simplificados; em telas maiores, a interface aproveita o espaço disponível para apresentar elementos adicionais. Na tela de login, por exemplo, a composição visual apresenta um único bloco em dispositivos menores e dois blocos em telas maiores.

Essas melhorias buscaram tornar o aplicativo mais funcional, organizar os dados e proporcionar uma experiência de consulta mais objetiva e consistente em diferentes dispositivos.

**Imagem 9 — Comparação da tela de login em dispositivos móveis e telas maiores, demonstrando a adaptação dos elementos visuais.**

<img width="484" height="537" alt="image" src="https://github.com/user-attachments/assets/c0c3983a-fb1a-475d-b45a-1af6f2279252" />
<img width="967" height="516" alt="image" src="https://github.com/user-attachments/assets/dd77386a-d609-401c-bbf6-33966ce61787" />

## 5. Melhoria escolhida: integração controlada com a Pluggy Sandbox

A melhoria escolhida para destacar no projeto foi o aprimoramento do processo de conexão financeira.

A integração foi restringida ao ambiente Pluggy Sandbox, eliminando opções de conexão desnecessárias para a finalidade demonstrativa.

Também foram implementados controles adicionais:

- Gerenciamento da conexão pelo backend.
- Manutenção das credenciais privadas no ambiente servidor.
- Restrição de uma conexão Pluggy por usuário.
- Validação da propriedade do Item conectado.
- Verificação da conexão antes das consultas.
- Processo de desconexão com remoção do Item na Pluggy e exclusão dos registros locais de conexão e das conversas associadas.

A melhoria buscou simplificar o fluxo de conexão, manter o ambiente de demonstração controlado e proporcionar maior previsibilidade no gerenciamento das conexões.

**Imagem 10 — Fluxo de conexão Pluggy Sandbox no aplicativo.**

<img width="969" height="335" alt="10" src="https://github.com/user-attachments/assets/fa88d47a-a213-4f3d-9b28-0687d4c6da5e" />
<img width="377" height="580" alt="101" src="https://github.com/user-attachments/assets/20981aa4-cdd6-4588-8214-90e813ddb948" />
<img width="342" height="547" alt="102" src="https://github.com/user-attachments/assets/8f02fb3a-7a2d-42d8-87c6-ad0935fc2538" />

**Imagem 11 — Processo de desconexão da integração Pluggy.**

<img width="1005" height="320" alt="11" src="https://github.com/user-attachments/assets/ab5a8074-2a19-4c08-ad16-54e14faac3c7" />
<img width="993" height="359" alt="111" src="https://github.com/user-attachments/assets/efdc7044-4141-479a-a964-d8f39e3a536a" />

## 6. Arquitetura e tecnologias

O Bússola Financeira utiliza tecnologias voltadas ao desenvolvimento de aplicações web, construção de interfaces, gerenciamento de dados, autenticação, integração com serviços externos e testes automatizados.

### 6.1 Stack tecnológica

| Categoria | Tecnologia | Finalidade |
|---|---|---|
| Linguagem | TypeScript | Desenvolvimento da lógica e das funcionalidades da aplicação |
| Interface | React 19 | Construção dos componentes e interfaces |
| Framework | TanStack Start | Estrutura da aplicação e execução de funções no servidor |
| Rotas | TanStack Router | Gerenciamento das rotas e navegação |
| Build | Vite | Ambiente de desenvolvimento e compilação |
| Estilização | Tailwind CSS 4 | Construção e organização dos estilos |
| Backend e autenticação | Supabase | Serviços de backend e autenticação de usuários |
| Banco de dados | PostgreSQL | Persistência das informações |
| Segurança | Row Level Security (RLS) | Controle de acesso aos registros |
| Integração financeira | Pluggy API | Conexão com instituições financeiras no ambiente Sandbox |
| Gráficos | Recharts | Apresentação visual dos dados financeiros |
| Consultas e cache | TanStack Query | Gerenciamento de consultas e dados assíncronos |
| Validação | Zod | Validação de dados |
| Formulários | React Hook Form | Gerenciamento de formulários |
| Testes | Vitest e Testing Library | Testes automatizados |
| Qualidade de código | ESLint e Prettier | Análise e padronização do código |

### 6.2 Banco de dados e persistência

O Supabase é utilizado como infraestrutura de backend, autenticação e acesso ao banco de dados PostgreSQL.

As migrações SQL, organizadas em `drizzle/migrations/`, registram alterações na estrutura do banco, incluindo tabelas, políticas de acesso e índices.

O projeto também contém configuração do Drizzle Kit para organização das migrações.

### 6.3 Organização dos arquivos

```text
src/
├── components/
│   └── bussola/
├── integrations/
│   └── supabase/
├── lib/
│   ├── bussola-data.ts
│   ├── bussola-engine.ts
│   ├── bussola-cloud-storage.ts
│   ├── pluggy.server.ts
│   ├── pluggy.functions.ts
│   └── pluggy-engine.ts
├── routes/
│   ├── auth.tsx
│   ├── index.tsx
│   └── _authenticated/
│       ├── chat.tsx
│       └── connections.tsx
└── start.ts

drizzle/
└── migrations/
```

A estrutura apresenta os principais diretórios e arquivos relacionados à aplicação, não necessariamente todos os arquivos existentes no repositório.

## 7. Ferramentas e processo de desenvolvimento

Além das tecnologias utilizadas na aplicação, o desenvolvimento contou com ferramentas de criação assistida, inteligência artificial, programação local e controle de versão.

### 7.1 Ferramentas utilizadas

| Ferramenta | Aplicação no desenvolvimento |
|---|---|
| Lovable | Criação inicial da aplicação e apoio à sua evolução |
| ChatGPT | Planejamento, definição de requisitos, análise de problemas, discussão de soluções e apoio às decisões técnicas |
| Codex — aplicativo desktop ChatGPT | Apoio à análise e ao desenvolvimento do projeto em ambiente local |
| Visual Studio Code | Ambiente de desenvolvimento e edição dos arquivos do projeto |
| Antigravity | Assistência às atividades de análise e implementação de melhorias no código |
| Codex — utilização no VS Code | Análise e implementação de alterações por meio de instruções em linguagem natural |
| Git | Controle de versão local, registro de alterações e histórico de desenvolvimento |
| GitHub | Hospedagem do repositório remoto e acompanhamento da evolução do projeto |

### 7.2 Metodologia de desenvolvimento

O projeto começou no Lovable e posteriormente passou por um processo de evolução em ambiente local, utilizando o Visual Studio Code.

Parte das melhorias foi conduzida por meio de interações conversacionais com ferramentas de assistência ao desenvolvimento. Em vez de realizar todas as alterações manualmente, foram utilizadas instruções em linguagem natural para solicitar análises, identificar problemas, discutir alternativas e implementar melhorias no código.

O processo envolveu ciclos de:

1. Identificação de necessidades e oportunidades de melhoria.
2. Análise da estrutura e do comportamento da aplicação.
3. Definição e discussão das soluções técnicas.
4. Implementação das alterações no código.
5. Verificação do funcionamento e ajustes.
6. Registro das versões e alterações utilizando Git.
7. Sincronização do repositório com o GitHub.

Essa abordagem permitiu combinar desenvolvimento assistido por IA com análise técnica, acompanhamento das alterações e controle de versão.

> **Importante:** ChatGPT, Codex e Antigravity foram utilizados como ferramentas de apoio ao desenvolvimento. Não fazem parte da stack de execução do aplicativo. Da mesma forma, a interface conversacional da Bússola utiliza lógica própria implementada em TypeScript, sem integração identificada com APIs de IA generativa no código analisado.

## 8. Autenticação e proteção dos dados

O aplicativo utiliza autenticação pelo Supabase e controles de acesso no backend.

Entre os mecanismos implementados estão:

- Validação dos tokens de sessão no servidor.
- Middleware de autenticação nas funções protegidas.
- Políticas RLS para restringir o acesso aos registros do usuário.
- Associação das conversas e conexões ao usuário autenticado.
- Validação da propriedade do Item Pluggy antes de operações relacionadas à conexão.
- Restrição do ambiente Pluggy ao Sandbox.

As credenciais privadas da integração são utilizadas no servidor e não devem ser disponibilizadas ao navegador.

Esses controles descrevem a implementação identificada no código do projeto e não representam uma certificação ou auditoria independente de segurança.

## 9. Execução local

Para executar o projeto localmente, são necessários Node.js e npm.

Clone o repositório:

```bash
git clone https://github.com/EngDeivisSilva/bussola-financeira.git
cd bussola-financeira
```

Instale as dependências:

```bash
npm install
```

Configure as variáveis de ambiente necessárias no ambiente de execução, conforme a integração utilizada. Não publique credenciais privadas.

Inicie o ambiente de desenvolvimento:

```bash
npm run dev
```

Outros comandos disponíveis:

```bash
npm run build
npm run lint
npm run test
```

## 10. Aplicativo publicado

**Endereço do aplicativo:** [https://app-bussola-financeira.lovable.app/](https://app-bussola-financeira.lovable.app/)

## 11. Repositório

O código-fonte está disponível publicamente no GitHub:

[https://github.com/EngDeivisSilva/bussola-financeira](https://github.com/EngDeivisSilva/bussola-financeira)

---

**Bússola Financeira — Trilhe o caminho do seu dinheiro.**
