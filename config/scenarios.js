export const scenarios = {
  // Modelo Fechado: baseado em VUs com Ramp-up, Platô e Ramp-down
  jornada_compra_fechado: {
    executor: 'ramping-vus',
    exec: 'checkoutFlow',
    startVUs: 0,
    stages: [
      { duration: '10s', target: 5 }, // Ramp-up
      { duration: '20s', target: 5 }, // Carga constante
      { duration: '10s', target: 0 }, // Ramp-down
    ],
    gracefulRampDown: '10s',
  },

  // Modelo Aberto: baseado em throughput (taxa de chegada)
  catalogo_aberto: {
    executor: 'ramping-arrival-rate',
    exec: 'catalogBrowseFlow',
    startRate: 2,
    timeUnit: '1s',
    preAllocatedVUs: 3,
    maxVUs: 10,
    stages: [
      { duration: '10s', target: 5 },
      { duration: '20s', target: 5 },
      { duration: '10s', target: 0 },
    ],
  },
};
