import { useState } from 'react'
import { getProntos } from '../../api'
import { useSocket } from '../../socket'
import useAtualizacao from '../../hooks/useAtualizacao'

const hora = (sql) => String(sql || '').split(' ')[1]?.slice(0, 5) || ''

/** Botão "Prontos" + lista, por horário, do que já saiu desta tela no expediente. */
export default function HistoricoProntos({ tela }) {
  const [aberto, setAberto] = useState(false)
  const [lista, setLista] = useState([])
  const carregar = () => getProntos(tela).then(setLista).catch(() => {})
  useAtualizacao(carregar)
  useSocket(() => void carregar())

  const total = lista.reduce((n, r) => n + r.quantidade, 0)

  return (
    <>
      <button type="button" className="kds-indicador kds-prontos-botao" onClick={() => { setAberto(true); carregar() }}>
        <b>{total}</b> prontos · ver histórico
      </button>
      {aberto && (
        <div className="account-modal-backdrop kds-prontos-fundo" onClick={(e) => e.target === e.currentTarget && setAberto(false)}>
          <section className="held-modal history-detail" role="dialog" aria-modal="true" aria-labelledby="prontos-titulo">
            <button type="button" className="account-modal-close icon-button" aria-label="Fechar" onClick={() => setAberto(false)}>×</button>
            <h2 id="prontos-titulo">Prontos deste expediente</h2>
            <p className="history-meta">Do mais recente para o mais antigo. Zera às 05:00.</p>
            {lista.length === 0 ? (
              <p>Nada foi dado como pronto ainda.</p>
            ) : (
              <ul className="kds-prontos-lista">
                {lista.map((r) => (
                  <li key={r.id}>
                    <time>{hora(r.pronto_em)}</time>
                    <b>{r.quantidade}×</b>
                    <span>
                      {r.item_nome}
                      {(r.ponto || r.observacao) && <small>{[r.ponto, r.observacao].filter(Boolean).join(' · ')}</small>}
                    </span>
                    <span className="kds-prontos-comanda">
                      #{r.comanda_numero}
                      {r.mesa ? <small>{/^\d+$/.test(r.mesa) ? `Mesa ${r.mesa}` : r.mesa}</small> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  )
}
