# Rapport MetaReal · Frontend

Aplicação estática em português para conhecer empreendimentos fictícios, escolher um terreno, montar uma residência e consultar as propostas de construção. A navegação principal funciona sem carteira. A implantação do site pertence ao repositório Rapport-MetaReal.

## Desenvolvimento

Com Node 22 LTS, use `npm ci` e `npm run dev`. Abra o caminho `/Rapport-MetaReal/` indicado pelo servidor. `npm run build` faz a checagem TypeScript e gera o diretório dist. `npm run preview` serve a compilação.

Valide com `npm run lint`, `npm test`, `npm run build`, `npx playwright install chromium` e `npm run test:e2e`. O teste de ponta a ponta visita a planta 2D, emite os dois certificados e recarrega a carteira. A variável opcional PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH seleciona um Chromium já instalado.

## Analytics

O `index.html` reutiliza a Google tag `G-MRDTQXT5RY` do site institucional, carregada de forma assíncrona. A configuração padrão registra a visualização inicial e pode usar cookies conforme as configurações da propriedade Google Analytics. Não há eventos personalizados de carteira, patrimônio ou projetos. A medição depende da rede e pode ser bloqueada pelo navegador; isso não impede o uso da aplicação. O teste `tests/analytics.test.ts` valida a inicialização sem acessar o Google.

## Dados, gráficos e rede

- src/data mantém o catálogo e a tabela de preços em centavos. src/domain inclui validação, serialização canônica, hash e orçamento.
- src/engine contém a maquete React Three Fiber, as peças paramétricas e os controles de câmera. As geometrias repetidas usam instanciamento. A qualidade inicial é Low. Mapa e planta 2D preservam a experiência em máquinas sem GPU.
- src/blockchain expõe a interface comum de leitura e comandos. SimulationAdapter usa saldo fictício e localStorage. As implementações local e Sepolia usam Wagmi Core, Viem, os contratos implantados e uma carteira injetada.
- src/features reúne navegação, orçamento exportável, propostas, patrimônio e administração. O navegador armazena o projeto completo. Exporte o JSON original para levar o projeto a outro dispositivo.
- scripts/metadata.mjs gera os metadados em public/metadata. As três vistas do catálogo são maquetes originais geradas em Blender por scripts/render_catalog.py. O visitante recebe apenas os WebP. A geometria explorável é desenhada em tempo real pelo navegador. As fontes DM Sans e Instrument Serif são distribuídas por Fontsource.

Todas as variáveis VITE_ se tornam públicas no build. Use o arquivo .env.example como referência. A configuração dos contratos parte dos manifestos confirmados pelo submódulo Solidity. Consulte os guias de implantação e uso no repositório principal.
