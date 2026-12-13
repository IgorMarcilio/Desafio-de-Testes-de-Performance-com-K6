export function generateUniqueUser(suffix, template) {
  const timestamp = Date.now();
  const randomSuffix = Math.floor(Math.random() * 100000);
  const emailPrefix = template ? template.email.split('@')[0] : 'user';

  return {
    name: `Usuario Teste ${suffix}`,
    email: `${emailPrefix}_${timestamp}_${randomSuffix}@teste.local`,
    password: template ? template.password : 'password123',
  };
}

export function generateDynamicProduct(baseName, categoryId = 1) {
  const timestamp = Date.now();
  const randomSuffix = Math.floor(Math.random() * 10000);
  return {
    name: `${baseName} - ${timestamp}_${randomSuffix}`,
    price: Math.floor(Math.random() * 500) + 50,
    categoryId: categoryId,
    stock: 100
  };
}
