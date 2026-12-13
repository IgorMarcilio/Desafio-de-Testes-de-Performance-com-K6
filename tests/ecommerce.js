import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { SharedArray } from 'k6/data';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

import { BASE_URL } from '../config/env.js';
import { scenarios } from '../config/scenarios.js';
import { generateUniqueUser } from '../helpers/dataGenerator.js';
import {
  checkoutDuration,
  checkoutSuccessRate,
  ordersCreatedCounter,
} from '../helpers/metrics.js';

// Leitura de massa de dados em memória compartilhada
const usersData = new SharedArray('seed-users', function () {
  return JSON.parse(open('../data/users.json'));
});

export const options = {
  scenarios,
  thresholds: {
    http_req_duration: ['p(95)<400'],
    http_req_failed: ['rate<0.10'],
    checkout_duration: ['p(95)<1000'],
    checkout_success_rate: ['rate>0.90'],
  },
};

// Executado uma única vez antes do início da carga
export function setup() {
  const runId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const maxVUs = 15;
  const usersByVu = [];

  for (let vu = 1; vu <= maxVUs; vu++) {
    const userTemplate = usersData[(vu - 1) % usersData.length];
    const user = generateUniqueUser(`setup_${runId}_vu_${vu}`, userTemplate);
    const regRes = http.post(
      `${BASE_URL}/auth/register`,
      JSON.stringify(user),
      { headers: { 'Content-Type': 'application/json' } }
    );

    check(regRes, { [`setup: usuário VU ${vu} registrado`]: (r) => r.status === 201 });
    usersByVu[vu - 1] = user;
  }

  return { runId, usersByVu };
}

// Cenário 1: Jornada de compra (modelo fechado baseado em VUs)
export function checkoutFlow(data) {
  const jsonHeaders = { 'Content-Type': 'application/json' };
  
  const vuIndex = (__VU > 0 ? __VU : 1) - 1;
  const user = (data.usersByVu && data.usersByVu[vuIndex % data.usersByVu.length]) || {
    name: 'User Fallback',
    email: 'admin@ecommerce.local',
    password: 'password123'
  };

  const userTemplate = usersData[vuIndex % usersData.length];
  const dynamicUser = generateUniqueUser(`vu_${data.runId}_${__VU}_${__ITER}`, userTemplate);

  let token = '';
  let loginSucceeded = false;

  group('01. Cadastro Dinâmico e Login', () => {
    const regRes = http.post(`${BASE_URL}/auth/register`, JSON.stringify(dynamicUser), {
      headers: jsonHeaders,
    });
    check(regRes, { 'cadastro único status 201': (r) => r.status === 201 });

    const loginRes = http.post(`${BASE_URL}/auth/login`, JSON.stringify(user), {
      headers: jsonHeaders,
    });
    loginSucceeded = check(loginRes, {
      'login status 200': (r) => r.status === 200,
      'login contém token': (r) => r.json('token') !== undefined,
    });

    if (loginSucceeded) {
      token = loginRes.json('token');
    }
  });

  if (!loginSucceeded || !token) {
    checkoutSuccessRate.add(false);
    return;
  }

  sleep(1); // Think time

  let cartAdded = false;

  group('02. Adição ao Carrinho e Checkout', () => {
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const productId = randomIntBetween(1, 50);

    const cartRes = http.post(
      `${BASE_URL}/cart/items`,
      JSON.stringify({ productId, quantity: 1 }),
      { headers: authHeaders }
    );
    cartAdded = check(cartRes, {
      'adicionar ao carrinho status 201': (r) => r.status === 201,
    });

    if (!cartAdded) {
      checkoutSuccessRate.add(false);
      return;
    }

    sleep(1); // Think time antes de finalizar pedido

    const orderRes = http.post(`${BASE_URL}/orders`, '{}', { headers: authHeaders });
    const success = check(orderRes, {
      'pedido finalizado status 201': (r) => r.status === 201,
    });

    checkoutDuration.add(orderRes.timings.duration);
    checkoutSuccessRate.add(success);
    if (success) {
      ordersCreatedCounter.add(1);
    }
  });

  sleep(1); // Think time
}

// Cenário 2: Navegação no catálogo (modelo aberto baseado em throughput)
export function catalogBrowseFlow() {
  group('03. Navegação no Catálogo', () => {
    const res = http.get(`${BASE_URL}/products?page=1&limit=20`);
    check(res, { 'catálogo status 200': (r) => r.status === 200 });
  });

  sleep(1); // Think time
}

// Exportação de relatório resumido
export function handleSummary(data) {
  return {
    "report.html": htmlReport(data),
    stdout: textSummary(data, { indent: " ", enableColors: true }),
  };
}
