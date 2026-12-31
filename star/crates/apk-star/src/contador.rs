//! Contador de trabalhos em andamento (pedidos, repassadores de eventos), com vaga
//! limitada (sem esperar) e espera pelo fim com prazo.

use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};

/// Contador compartilhado. Cada [`Guarda`] conta um trabalho até sair de escopo.
#[derive(Clone, Default)]
pub struct Contador(Arc<(Mutex<usize>, Condvar)>);

/// Um trabalho contado; ao sair de escopo (mesmo em pânico), libera a vaga.
pub struct Guarda(Contador);

fn travar(m: &Mutex<usize>) -> MutexGuard<'_, usize> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

impl Contador {
    /// Conta mais um trabalho, sem limite.
    pub fn entrar(&self) -> Guarda {
        *travar(&self.0.0) += 1;
        Guarda(self.clone())
    }

    /// Conta mais um trabalho se houver vaga (menos de `limite` em andamento); sem vaga,
    /// devolve `None` na hora, sem esperar.
    pub fn tentar_entrar(&self, limite: usize) -> Option<Guarda> {
        let mut n = travar(&self.0.0);
        if *n >= limite.max(1) {
            return None;
        }
        *n += 1;
        drop(n);
        Some(Guarda(self.clone()))
    }

    /// Quantos trabalhos estão em andamento.
    pub fn atual(&self) -> usize {
        *travar(&self.0.0)
    }

    /// Espera até não haver trabalho em andamento, no máximo `prazo`. `true` se zerou.
    pub fn esperar_zero(&self, prazo: Duration) -> bool {
        let (m, cv) = &*self.0;
        let fim = Instant::now() + prazo;
        let mut n = travar(m);
        while *n > 0 {
            let agora = Instant::now();
            if agora >= fim {
                return false;
            }
            n = match cv.wait_timeout(n, fim - agora) {
                Ok((g, _)) => g,
                Err(e) => e.into_inner().0,
            };
        }
        true
    }
}

impl Drop for Guarda {
    fn drop(&mut self) {
        let (m, cv) = &*(self.0).0;
        let mut n = travar(m);
        *n = n.saturating_sub(1);
        drop(n);
        cv.notify_all();
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    use std::thread;

    #[test]
    fn conta_e_libera() {
        let c = Contador::default();
        let a = c.entrar();
        let b = c.entrar();
        assert_eq!(c.atual(), 2);
        drop(a);
        assert_eq!(c.atual(), 1);
        assert!(!c.esperar_zero(Duration::from_millis(20)));
        drop(b);
        assert!(c.esperar_zero(Duration::from_millis(20)));
    }

    #[test]
    fn tentar_entrar_nao_espera() {
        let c = Contador::default();
        let a = c.tentar_entrar(2).expect("vaga");
        let _b = c.tentar_entrar(2).expect("vaga");
        assert!(c.tentar_entrar(2).is_none());
        drop(a);
        assert!(c.tentar_entrar(2).is_some());
    }

    #[test]
    fn guarda_libera_em_panico() {
        let c = Contador::default();
        let c2 = c.clone();
        let r = thread::spawn(move || {
            let _g = c2.entrar();
            panic!("de propósito");
        })
        .join();
        assert!(r.is_err());
        assert_eq!(c.atual(), 0);
    }
}
