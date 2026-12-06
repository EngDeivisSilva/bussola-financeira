# Integração Pluggy Sandbox

- [x] Corrigir totais do chat por intenção: gastos, recebimentos bancários e créditos de cartão separados; validar salário, academia, energia e data de Brasília (59 testes).
- [x] Corrigir filtros por categoria, resumos recolhidos, direção pelo tipo, traduções e datas do chat Pluggy.
- [x] Comparar valores originais e exibidos das compras apontadas e validar os ajustes (sessão real, 49 testes e desktop/celular).
- [x] Criar isolamento da conexão Pluggy e origem `plaid_demo`/`pluggy` nas conversas.
- [x] Gerar tokens somente no backend autenticado e validar a propriedade do Item.
- [x] Implementar widget oficial, sincronização limitada e atualização manual.
- [x] Exibir contas e transações Pluggy com todos os estados e sem misturar fontes.
- [x] Associar o chat à origem da conversa, preservando a demonstração Plaid.
- [x] Adicionar testes das regras de acesso, origem e paginação; validar build e interface.
- [x] Informar segredos pendentes e o passo a passo da conexão Sandbox.
- [ ] Criar uma nova conexão pelo widget oficial — não exercitado nesta correção; leitura e chat da conexão Sandbox existente foram validados com sessão real.
- [x] Restringir o widget Pluggy Connect ao conector Sandbox (`id = 2`) e adicionar desconexão segura com confirmação e limpeza do histórico Pluggy.
- [x] Limitar a criação de conexão Pluggy Sandbox a um único Item ativo por usuário (sem `avoidDuplicates`, com proteção contra cliques simultâneos) e simplificar visualmente a página Minhas conexões quando conectada.
