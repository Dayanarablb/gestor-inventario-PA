package ec.espe.gestorinventario.aop;

/**
 * Lo implementa un servicio anotado con {@code @ResilienteIA} que sabe construir una
 * respuesta degradada con datos locales cuando el proveedor de IA falla.
 */
public interface FallbackIA {

    /**
     * @param metodo     nombre del método protegido (ej. "consultar", "clasificar")
     * @param argumentos argumentos originales del método protegido
     * @param causa      error que provocó la degradación (timeout, 429, 5xx, pool lleno...)
     * @return respuesta alternativa del mismo tipo que devuelve el método dentro del CompletableFuture
     */
    Object respuestaDegradada(String metodo, Object[] argumentos, Throwable causa);
}
