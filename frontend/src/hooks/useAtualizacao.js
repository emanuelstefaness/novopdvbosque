import { useEffect, useRef } from 'react'

/** Recarrega a cada 15 s: rede de segurança caso um aviso em tempo real se perca (Wi-Fi, servidor reiniciado). */
export default function useAtualizacao(carregar, intervalo = 15000) {
  const ref = useRef(carregar)
  useEffect(() => { ref.current = carregar })
  useEffect(() => {
    void ref.current()
    const t = setInterval(() => void ref.current(), intervalo)
    return () => clearInterval(t)
  }, [intervalo])
}
