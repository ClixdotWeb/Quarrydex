const http = require('http');

const routes = [
  '/',
  '/sales',
  '/sales/new',
  '/sales/quick',
  '/weighbridge',
  '/inventory',
  '/dispatch',
  '/customers',
  '/vehicles',
  '/purchases',
  '/finance',
  '/reports',
  '/settings',
];

async function checkRoute(route) {
  return new Promise((resolve) => {
    http.get(`http://localhost:3000${route}`, (res) => {
      resolve({ route, status: res.statusCode });
    }).on('error', (err) => {
      resolve({ route, status: 'ERROR', error: err.message });
    });
  });
}

async function run() {
  console.log('Testing frontend routes on http://localhost:3000...\n');
  let allPass = true;
  for (const r of routes) {
    const res = await checkRoute(r);
    const pass = res.status === 200;
    if (!pass) allPass = false;
    console.log(`${r.padEnd(20)} -> ${res.status} ${pass ? '✅' : '❌'}`);
  }
  console.log(`\nResult: ${allPass ? 'ALL ROUTES ACCESSIBLE & RETURNED 200 OK! 🚀' : 'SOME ROUTES FAILED'}`);
}

run();
