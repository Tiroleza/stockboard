# Espaços de publicidade

O layout das telas autenticadas tem dois espaços laterais de publicidade.
Em telas a partir de 1280px, aparece a lateral direita. A partir de 1600px,
aparecem as duas. Em celular/tablet os espaços ficam ocultos para preservar
a área de trabalho. O espaço é um placeholder visual, sem script ou rastreamento.

`AdSidebar` mantém os identificadores `sidebar-left` e `sidebar-right`, que
poderão ser ligados a unidades de anúncio do Google AdSense. A configuração
real de publicação, conta e unidades será uma etapa separada.

O layout não monta os espaços quando `user.plan === 'VIP'`. A propriedade
opcional `plan` foi preparada no contrato do usuário; quando a API passar a
retornar o plano da empresa no cadastro/login, a regra será aplicada. Contas
sem plano definido são tratadas como gratuitas para esta apresentação.

A API atual ainda não fornece plano e não há cobrança ou concessão de VIP.
Não usar um botão ou localStorage como confirmação de assinatura paga.
Na integração futura, a fonte do plano deve ser o backend; atualizar o plano
na sessão após uma mudança de assinatura. OWNER/ASSISTANT são permissões de
usuário, não planos, e não participam da regra de publicidade.

Se anúncios reais forem adicionados, o script também deve ser carregado
somente para quem tem publicidade habilitada; ocultar apenas o CSS não basta.
