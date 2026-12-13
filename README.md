# Trabalho – Desafio de Testes de Performance com K6

Projeto de teste de performance utilizando **Grafana K6** integrado à API de E-commerce (`ecommerce_performance_lab_api`).

---

## 📋 Requisitos do Desafio

Você deve utilizar no seu teste os conceitos abaixo:

• Rampup e Rampdown (stages)  
• Think Time (sleep)  
• Checks  
• Thresholds  
• Geração dinâmica de dados para cadastros com informações que não podem ser repetidas (exemplo: geração de dados únicos para cadastrar um usuário ou pet)  
• Reaproveitamento de dados de outra request (exemplo: utilização de um token de autenticação gerado em outra request)  
• Variáveis de ambiente  
• Leitura e utilização de massa de dados de teste de arquivo externo através de shared array (Data Driven Test)  
• Uso da função "setup"  
• Criação de métricas customizadas  
• Aplicação de carga com modelo fechado (carga baseada em quantidade de usuários virtuais)  
• Aplicação de carga com modelo aberto (carga baseada em um throughput)  
• Modularização de testes  

> **Atenção:** O README.md do projeto deve conter uma explicação onde cada conceito acima foi aplicado no código.

---

## 📑 Explicação onde cada conceito foi aplicado no código

| Conceito | Aplicação no projeto |
|---|---|
| **Rampup e Rampdown (stages)** | Em `config/scenarios.js`, no cenário `jornada_compra_fechado`, a propriedade `stages` configura o Ramp-up (10s até 5 VUs), Platô (20s mantendo 5 VUs) e Ramp-down (10s reduzindo a 0 VUs). O cenário `catalogo_aberto` também utiliza `stages` para variar a taxa de chegada de requisições. |
| **Think Time (sleep)** | Em `tests/ecommerce.js`, nas funções `checkoutFlow` e `catalogBrowseFlow`, utilizando chamadas `sleep(1)` entre os passos de autenticação, adição ao carrinho e checkout para simular o tempo de resposta e reflexão de um usuário humano real. |
| **Checks** | Em `tests/ecommerce.js`, com validações através de `check()` verificando os status HTTP (200, 201) de cadastro, login, carrinho, pedido e catálogo, além de checar a presença do token JWT. |
| **Thresholds** | Em `tests/ecommerce.js`, no objeto `options.thresholds`, foram definidos:<br>• `http_req_duration: ['p(95)<400']` (SLO do enunciado: latência de 95% das requisições de até 400ms)<br>• `http_req_failed: ['rate<0.10']` (tolerância de falhas HTTP de até 10%, acomodando erros simulados pela API)<br>• `checkout_duration: ['p(95)<1000']` (tempo máximo de 1s para o checkout)<br>• `checkout_success_rate: ['rate>0.90']` (meta de 90% de sucesso nas compras). |
| **Geração dinâmica de dados para cadastros** | Em `helpers/dataGenerator.js`, na função `generateUniqueUser()`, gerando e-mails e nomes dinâmicos únicos baseados em timestamp e sufixo aleatório (`${emailPrefix}_${timestamp}_${randomSuffix}@teste.local`) para evitar erro de duplicidade (`409`). |
| **Reaproveitamento de dados de outra request** | Em `tests/ecommerce.js`: o token JWT gerado na requisição de login (`POST /auth/login`) é capturado via `loginRes.json('token')` e reaproveitado no cabeçalho `Authorization: Bearer <token>` para autenticar as requisições de carrinho (`POST /cart/items`) e checkout (`POST /orders`). |
| **Variáveis de ambiente** | Em `config/env.js`, a constante `BASE_URL` lê `__ENV.BASE_URL` fornecida via linha de comando/ambiente, com fallback padrão para `http://localhost:3000`. |
| **Leitura e utilização de massa de dados (SharedArray)** | Em `tests/ecommerce.js`, o arquivo `data/users.json` é lido de forma compartilhada em memória usando `new SharedArray('seed-users', ...)` como base de dados de teste (Data-Driven Testing). |
| **Uso da função "setup"** | Em `tests/ecommerce.js`, a função `setup()` executa uma única vez antes do início da carga para registrar os usuários iniciais de cada VU e disponibilizar a lista `usersByVu` aos cenários. |
| **Criação de métricas customizadas** | Em `helpers/metrics.js`, foram declaradas e registradas 3 métricas:<br>• `checkoutDuration` (Trend): mede a duração do fechamento do pedido.<br>• `checkoutSuccessRate` (Rate): mede a taxa de sucesso da criação de pedidos.<br>• `ordersCreatedCounter` (Counter): contador de pedidos concluídos com sucesso. |
| **Aplicação de carga com modelo fechado** | Em `config/scenarios.js`, o cenário `jornada_compra_fechado` utiliza o executor `ramping-vus`, aplicando carga baseada no número de Usuários Virtuais (VUs) simultâneos no fluxo de compra (`checkoutFlow`). |
| **Aplicação de carga com modelo aberto** | Em `config/scenarios.js`, o cenário `catalogo_aberto` utiliza o executor `ramping-arrival-rate`, aplicando carga baseada em Throughput (taxa de chegada de requisições por segundo) no catálogo (`catalogBrowseFlow`). |
| **Modularização de testes** | O projeto foi estruturado em módulos separados e coesos: `config/` (ambiente e cenários), `data/` (massa externa JSON), `helpers/` (gerador de dados e métricas) e `tests/` (testes automatizados Jest em `api.test.js` e K6 em `ecommerce.js`). |

---

## 📊 Dashboard da Execução Principal

O arquivo HTML do **Web Dashboard** oficial do Grafana K6 gerado pela execução do teste está salvo na raiz:
- [`dashboard-ecommerce.html`](./dashboard-ecommerce.html)
- Relatório HTML adicional via `k6-reporter`: [`report.html`](./report.html)

### Análise dos Resultados da Execução:
- **Total de requisições:** 376 requests.
- **Latência média (`http_req_duration`):** 34.23 ms (p(95) = 52.45 ms) — **Aprovado com folga dentro do SLO de 400 ms** do enunciado.
- **Taxa de falhas HTTP (`http_req_failed`):** 8.24% — Aprovado dentro do threshold de tolerância (`< 0.10`).
- **Duração do Checkout (`checkout_duration`):** média de 51.81 ms (p(95) = 54.23 ms) — Aprovado dentro do limite configurado.
- **Taxa de sucesso de compras (`checkout_success_rate`):** 39.21% — Abaixo da meta de 90%. Esse comportamento é esperado e comprova a degradação da API quando submetida a concorrência, conforme planejado na aplicação didática para o endpoint `/orders`.

---

## 🛠️ Como Executar

### 1. Iniciar a API

Em um terminal, a partir da pasta raiz do projeto:

```bash
npm install
npm start
```

A API estará rodando em `http://localhost:3000`.

### 2. Executar os Testes de Performance com K6

Em outro terminal, a partir da pasta raiz do projeto:

```bash
export K6_WEB_DASHBOARD=true
export K6_WEB_DASHBOARD_EXPORT=dashboard-ecommerce.html
k6 run tests/ecommerce.js
```

Ou através do script npm configurado no `package.json`:

```bash
npm run test:k6
```

O dashboard oficial será atualizado no arquivo `dashboard-ecommerce.html`.
