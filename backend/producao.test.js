/**
 * Produção: aumentar quantidade de item já pronto volta para a fila; histórico de prontos.
 * Banco em memória: não toca no banco real.
 */
import test, { after } from "node:test";
import assert from "node:assert/strict";
import express from "express";

process.env.PDV_DB_PATH = ":memory:";

const { db, initDb } = await import("./db.js");
const { comandasRouter } = await import("./routes/comandas.js");
const { pedidosRouter } = await import("./routes/pedidos.js");
initDb();

const app = express();
app.use(express.json());
app.set("db", db);
app.set("io", { to: () => ({ emit() {} }) });
app.use((req, _res, next) => ((req.user = { isCaixa: true, name: "Caixa Teste" }), next()));
app.use("/comandas", comandasRouter);
app.use("/pedidos", pedidosRouter);
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const url = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());
const call = async (path, method = "GET", body) => {
  const r = await fetch(url + path, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};

const cat = (nome, slug) => Number(db.prepare("INSERT INTO categories(name,slug,sort_order) VALUES(?,?,1)").run(nome, slug).lastInsertRowid);
const item = (c, nome, flag) => Number(db.prepare(`INSERT INTO items(category_id,name,price,${flag}) VALUES(?,?,10,1)`).run(c, nome).lastInsertRowid);
const ESP = item(cat("Espetinhos", "espetinhos"), "Gado com Bacon", "is_grill");
const CAIP = item(cat("Caipirinhas", "caipirinhas"), "Caipirinha", "is_bar");

await call("/comandas/5/open", "POST", { mesa: "8" });
const lancar = async (item_id, quantity) => (await call("/pedidos", "POST", { comanda_id: 5, item_id, quantity })).data.id;
const fila = async (tela) => (await call(`/pedidos/${tela}`)).data.reduce((n, p) => n + p.quantity, 0);
const total = () => db.prepare("SELECT SUM(quantity) n FROM pedidos WHERE comanda_id=5 AND status!='cancelled'").get().n;

test("churrasqueira: +1 em item já pronto volta só a unidade nova", async () => {
  const id = await lancar(ESP, 2);
  assert.equal((await call(`/pedidos/churrasqueira-ready/${id}`, "PATCH", {})).status, 200);
  assert.equal(await fila("grill"), 0);
  assert.equal((await call(`/pedidos/${id}`, "PATCH", { quantity: 3 })).status, 200);
  assert.equal(await fila("grill"), 1);
  assert.equal(total(), 3, "a conta continua com 3");
});

test("churrasqueira: +1 antes de ficar pronto só soma na mesma linha", async () => {
  const id = await lancar(ESP, 1);
  await call(`/pedidos/${id}`, "PATCH", { quantity: 2 });
  assert.equal(db.prepare("SELECT quantity FROM pedidos WHERE id=?").get(id).quantity, 2);
  assert.equal(await fila("grill"), 3);
});

test("bar: +1 em item já pronto volta só a unidade nova", async () => {
  const id = await lancar(CAIP, 1);
  await call(`/pedidos/${id}/sector-status`, "PATCH", { sector: "bar", status: "ready" });
  assert.equal(await fila("bar"), 0);
  await call(`/pedidos/${id}`, "PATCH", { quantity: 2 });
  assert.equal(await fila("bar"), 1);
});

test("histórico de prontos: quantidades, sem duplicar, e só do expediente", async () => {
  const id = await lancar(ESP, 3);
  await call(`/pedidos/churrasqueira-ready/${id}`, "PATCH", { one: true });
  await call(`/pedidos/churrasqueira-ready/${id}`, "PATCH", {});
  await call(`/pedidos/churrasqueira-ready/${id}`, "PATCH", {});
  const grill = (await call("/pedidos/prontos/grill")).data.filter((r) => r.pedido_id === id);
  assert.deepEqual(grill.map((r) => r.quantidade).sort(), [1, 2]);
  assert.equal(grill[0].comanda_numero, 5);
  assert.equal(grill[0].mesa, "8");
  assert.equal((await call("/pedidos/prontos/bar")).data.length, 1);
  db.prepare("UPDATE producao_log SET pronto_em = datetime('now','localtime','-2 days')").run();
  assert.equal((await call("/pedidos/prontos/grill")).data.length, 0, "expediente anterior não aparece");
});
