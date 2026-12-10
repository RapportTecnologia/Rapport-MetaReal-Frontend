# Orientação para desenvolvimento

Mantenha recursos de interface em src/features, regras determinísticas em src/domain, primitivas da cena em src/engine e comunicação Ethereum em src/blockchain. Preserve o modo simulado sem carteira e o primeiro carregamento sem Three.js.

Use Node 22, npm ci e o lock versionado. Execute lint, typecheck, testes unitários, build e testes de navegador. Confira o subcaminho /Rapport-MetaReal/ e a atualização de uma rota com hash. Mantenha o fluxo de aquisição completo testável sem WebGL. Prefira rótulos acessíveis e estados de lote com texto.

Evite dados pessoais nos contratos e segredos nas variáveis VITE_. Considere a carteira, a rede e o bytecode antes de cada envio. Trabalhe em feature/ ou fix/. Publique o commit do frontend antes de fixá-lo no superprojeto.
