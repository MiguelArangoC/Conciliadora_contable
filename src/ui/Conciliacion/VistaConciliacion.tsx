import React, { useState } from 'react';
import { useApp } from '../../estado/AppContext';
import { OrigenPartida } from '../../motor/tipos';
import { TablaPartidas } from './TablaPartidas';
import { DialogoPegar } from './DialogoPegar';
import { DialogoCargarArchivo } from './DialogoCargarArchivo';
import { leerMatriz, MapeoColumnas } from '../../motor/lector';
import { formatearEtiquetaFila } from '../../motor/utilidades';
import { Sparkles, AlertTriangle } from 'lucide-react';

export const VistaConciliacion: React.FC = () => {
  const { estado, dispatch } = useApp();
  const [ladoPegar, setLadoPegar] = useState<OrigenPartida | undefined>(undefined);
  const [ladoArchivo, setLadoArchivo] = useState<OrigenPartida | undefined>(undefined);

  const manejarGuardarPegar = (texto: string, mapeo?: MapeoColumnas) => {
    if (ladoPegar) {
      dispatch({
        type: 'PEGAR_DATOS',
        payload: { origen: ladoPegar, texto, mapeo },
      });
      setLadoPegar(undefined);
    }
  };

  const manejarGuardarArchivo = (
    filas: readonly (readonly string[])[],
    mapeo?: MapeoColumnas
  ) => {
    if (ladoArchivo) {
      const partidas = leerMatriz(filas, ladoArchivo, mapeo);
      dispatch({
        type: 'ACTUALIZAR_PARTIDAS_RAW',
        payload: { origen: ladoArchivo, partidas },
      });
      setLadoArchivo(undefined);
    }
  };

  const cargarDatosEjemplo = () => {
    const ejemploAuxiliar = [
      'Fecha\tValor\tDescripción',
      '10/11/2026\t1.500.000\tFactura Venta 101 - Inversiones SAS',
      '12/11/2026\t2.350.000\tFactura Venta 102 - Distribuidora Andina',
      '15/11/2026\t-800.000\tPago Nómina Quincena 1',
      '18/11/2026\t450.000\tAbono Cliente Gómez',
      '20/11/2026\t3.000.000\tFactura Venta 103 - Almacenes Éxito',
      '22/11/2026\t120.000\tFactura Venta 104 - Minorista',
      '25/11/2026\t-350.000\tServicios Públicos Enel',
      '26/11/2026\t50.000\tCobro transporte',
      '28/11/2026\t70.000\tCobro embalaje',
    ].join('\n');

    const ejemploExtracto = [
      'Fecha\tValor\tDescripción',
      '11/11/2026\t1.500.000\tConsignación Nacional Inversiones',
      '13/11/2026\t2.350.000\tTransferencia Recibida Andina',
      '15/11/2026\t-800.000\tDébito Dispersión Nómina',
      '20/11/2026\t3.000.000\tTransferencia ACH Almacenes',
      '24/11/2026\t-350.000\tPago PSE Enel Colombia',
      '27/11/2026\t120.000\tDepósito Cheque Minorista (Suma cobros)',
      '28/11/2026\t-12.450\tGravamen Movimiento Financiero 4x1000',
      '29/11/2026\t-45.000\tComisión Manejo de Cuenta Bancaria',
      '20/11/2026\t450.000\tDepósito en Efectivo Corresponsal',
    ].join('\n');

    dispatch({
      type: 'PEGAR_DATOS',
      payload: { origen: 'auxiliar', texto: ejemploAuxiliar },
    });
    dispatch({
      type: 'PEGAR_DATOS',
      payload: { origen: 'extracto', texto: ejemploExtracto },
    });
  };

  const parejas = estado.resultado?.parejas ?? [];
  const pendientesAuxiliar = estado.resultado?.pendientesAuxiliar ?? [];
  const pendientesExtracto = estado.resultado?.pendientesExtracto ?? [];
  const invalidas = estado.resultado?.partidasInvalidas ?? [];

  const invalidasAuxiliar = invalidas.filter((i) => i.origen === 'auxiliar');
  const invalidasExtracto = invalidas.filter((i) => i.origen === 'extracto');

  const sinDatos =
    estado.partidasAuxiliarRaw.length === 0 && estado.partidasExtractoRaw.length === 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      {invalidas.length > 0 && (
        <div
          role="alert"
          style={{
            margin: '1rem 1.5rem 0 1.5rem',
            padding: '0.85rem 1.25rem',
            backgroundColor: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            color: '#92400e',
            fontSize: '0.85rem',
          }}
        >
          <AlertTriangle size={18} color="#d97706" style={{ flexShrink: 0 }} />
          <div>
            <strong>Aviso de carga:</strong>{' '}
            Se {invalidas.length === 1 ? 'excluyó 1 fila inválida' : `excluyeron ${invalidas.length} filas inválidas`} del análisis (
            {invalidas
              .map(
                (invalida) =>
                  `${formatearEtiquetaFila(invalida.origen, invalida.filaOrigen)}: ${invalida.motivoInvalidez}`
              )
              .join('; ')}
            ).
          </div>
        </div>
      )}

      {!sinDatos && !estado.resultado && (
        <div
          role="status"
          style={{
            margin: '1rem 1.5rem 0 1.5rem',
            padding: '0.85rem 1.25rem',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '10px',
            color: '#1e40af',
            fontSize: '0.85rem',
          }}
        >
          Hay datos cargados. Pulse <strong>Analizar</strong> para conciliar (si cambió ajustes o listas, el resultado anterior se borra).
        </div>
      )}

      {sinDatos && (
        <div
          style={{
            margin: '1.5rem 1.5rem 0 1.5rem',
            padding: '1rem 1.5rem',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h4 style={{ color: '#1e40af', fontSize: '0.95rem', fontWeight: 600 }}>
              ¿Primera vez? Prueba con datos de ejemplo
            </h4>
            <p style={{ color: '#3b82f6', fontSize: '0.85rem' }}>
              Carga un conjunto de auxiliares contables y extractos bancarios en COP con comisiones y cobros agrupados para ver la conciliación en acción.
            </p>
          </div>
          <button type="button" className="btn-secondary" onClick={cargarDatosEjemplo}>
            <Sparkles size={16} color="#2563eb" />
            <span>Cargar Datos de Ejemplo</span>
          </button>
        </div>
      )}

      <main className="conciliacion-layout">
        <TablaPartidas
          origen="auxiliar"
          titulo="Auxiliar Contable (Libros)"
          partidasRaw={estado.partidasAuxiliarRaw}
          parejas={parejas}
          pendientes={pendientesAuxiliar}
          invalidas={invalidasAuxiliar}
          partidaSeleccionadaId={estado.partidaSeleccionadaId}
          onSeleccionarPartida={(id) =>
            dispatch({
              type: 'SELECCIONAR_PARTIDA',
              payload: estado.partidaSeleccionadaId === id ? undefined : id,
            })
          }
          onAbrirPegar={() => setLadoPegar('auxiliar')}
          onAbrirArchivo={() => setLadoArchivo('auxiliar')}
          onLimpiar={() => dispatch({ type: 'LIMPIAR_LISTA', payload: 'auxiliar' })}
        />

        <TablaPartidas
          origen="extracto"
          titulo="Extracto Bancario"
          partidasRaw={estado.partidasExtractoRaw}
          parejas={parejas}
          pendientes={pendientesExtracto}
          invalidas={invalidasExtracto}
          partidaSeleccionadaId={estado.partidaSeleccionadaId}
          onSeleccionarPartida={(id) =>
            dispatch({
              type: 'SELECCIONAR_PARTIDA',
              payload: estado.partidaSeleccionadaId === id ? undefined : id,
            })
          }
          onAbrirPegar={() => setLadoPegar('extracto')}
          onAbrirArchivo={() => setLadoArchivo('extracto')}
          onLimpiar={() => dispatch({ type: 'LIMPIAR_LISTA', payload: 'extracto' })}
        />
      </main>

      {ladoPegar && (
        <DialogoPegar
          origen={ladoPegar}
          onCerrar={() => setLadoPegar(undefined)}
          onGuardar={manejarGuardarPegar}
        />
      )}

      {ladoArchivo && (
        <DialogoCargarArchivo
          origen={ladoArchivo}
          formatoNumero={estado.configuracion.formatoNumero}
          onCerrar={() => setLadoArchivo(undefined)}
          onCargar={manejarGuardarArchivo}
        />
      )}
    </div>
  );
};
