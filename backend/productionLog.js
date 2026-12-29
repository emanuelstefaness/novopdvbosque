// Registro do que foi dado como "pronto" nas telas de produção, para conferência durante o expediente.
// Guarda um retrato (nome, mesa, número) para continuar legível depois que a comanda for reutilizada.

// O expediente vira às 05:00: o histórico zera sem cortar um fechamento que passe da meia-noite.
const INICIO_DO_EXPEDIENTE = "datetime('now','localtime','-5 hours','start of day','+5 hours')";

export function registrarPronto(db, pedidoId, tela, quantidade, quem) {
  if (!['grill', 'bar'].includes(tela) || !(quantidade > 0)) return;
  db.prepare(`
    INSERT INTO producao_log (pedido_id, tela, quantidade, item_nome, comanda_numero, mesa, ponto, observacao, quem)
    SELECT p.id, ?, ?,
      CASE WHEN ei.name IS NOT NULL THEN 'Prato Feito — ' || ei.name ELSE i.name END,
      COALESCE(c.production_number, c.id), c.mesa, p.meat_point, p.observations, ?
    FROM pedidos p
    JOIN items i ON i.id = p.item_id
    JOIN comandas c ON c.id = p.comanda_id
    LEFT JOIN items ei ON ei.id = p.prato_feito_espetinho_id
    WHERE p.id = ?
  `).run(tela, quantidade, quem || null, pedidoId);
  db.prepare("DELETE FROM producao_log WHERE pronto_em < datetime('now','localtime','-3 days')").run();
}

export function prontosDoExpediente(db, tela) {
  return db
    .prepare(`SELECT * FROM producao_log WHERE tela = ? AND pronto_em >= ${INICIO_DO_EXPEDIENTE} ORDER BY pronto_em DESC, id DESC`)
    .all(tela);
}
