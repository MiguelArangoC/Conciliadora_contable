import React, { useState } from 'react';
import { OrigenPartida } from '../../motor/tipos';
import {
  contarFilasDeDatos,
  detectarDelimitador,
  detectarSiEsEncabezado,
  inferirMapeoColumnas,
  MapeoColumnas,
} from '../../motor/lector';
import { SelectorMapeoYPrevia } from './SelectorMapeoYPrevia';
import { X, Check } from 'lucide-react';

interface DialogoPegarProps {
  readonly origen: OrigenPartida;
  readonly onCerrar: () => void;
  readonly onGuardar: (texto: string, mapeo?: MapeoColumnas) => void;
}

const MAPEO_INICIAL: MapeoColumnas = {
  indiceColumnaFecha: 0,
  indiceColumnaValor: 1,
  indiceColumnaDescripcion: 2,
  tieneEncabezado: true,
};

export const DialogoPegar: React.FC<DialogoPegarProps> = ({ origen, onCerrar, onGuardar }) => {
  const [texto, setTexto] = useState('');
  const [mostrarOpcionesAvanzadas, setMostrarOpcionesAvanzadas] = useState(false);
  const [mapeoManual, setMapeoManual] = useState<MapeoColumnas>(MAPEO_INICIAL);

  const tituloLado = origen === 'auxiliar' ? 'Auxiliar Contable' : 'Extracto Bancario';
  const lineas = texto
    .split(/\r?\n/)
    .map((linea) => linea.trim())
    .filter((linea) => linea.length > 0);

  const delimitador = texto ? detectarDelimitador(texto) : '\t';
  const filasMuestra = lineas.slice(0, 4).map((linea) => linea.split(delimitador));
  const matriz = lineas.map((linea) => linea.split(delimitador));
  const tieneEncabezado = detectarSiEsEncabezado(matriz[0] ?? []);
  const mapeoDetectado = inferirMapeoColumnas(matriz, tieneEncabezado);
  const mapeo: MapeoColumnas = mostrarOpcionesAvanzadas
    ? mapeoManual
    : { ...mapeoDetectado, tieneEncabezado };
  const maxColumnas = Math.max(...filasMuestra.map((fila) => fila.length), 3);
  const cantidadPartidas = contarFilasDeDatos(lineas.length, mapeo.tieneEncabezado);

  const manejarGuardar = () => {
    if (!texto.trim()) return;
    onGuardar(texto, mapeo);
    onCerrar();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        padding: '1rem',
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '1rem 1.25rem',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
            Pegar datos en {tituloLado}
          </h3>
          <button
            type="button"
            onClick={onCerrar}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
          >
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: '1.25rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ fontSize: '0.85rem', color: '#64748b' }}>
            Copia las celdas directamente desde Excel o un CSV con columnas de Fecha, Valor y Descripción y pégalas a continuación:
          </p>

          <textarea
            className="textarea-pegar"
            placeholder="Ejemplo:&#10;25/11/2026	500.000	Pago factura proveedor&#10;26/11/2026	-120.000	Retención en la fuente"
            value={texto}
            onChange={(evento) => {
              setTexto(evento.target.value);
              setMostrarOpcionesAvanzadas(false);
            }}
            autoFocus
          />

          {lineas.length > 0 && (
            <SelectorMapeoYPrevia
              filasMuestra={filasMuestra}
              maxColumnas={maxColumnas}
              mostrarMapeo={mostrarOpcionesAvanzadas}
              onToggleMapeo={() => {
                if (!mostrarOpcionesAvanzadas) {
                  setMapeoManual({ ...mapeoDetectado, tieneEncabezado });
                }
                setMostrarOpcionesAvanzadas(!mostrarOpcionesAvanzadas);
              }}
              mapeo={mapeo}
              onChangeMapeo={(nuevoMapeo) => {
                setMapeoManual(
                  nuevoMapeo.indiceColumnaValor !== mapeo.indiceColumnaValor
                    ? { ...nuevoMapeo, indiceColumnaDebito: undefined, indiceColumnaCredito: undefined }
                    : nuevoMapeo
                );
              }}
              resumenConteo={`Vista previa (${lineas.length} filas detectadas)`}
            />
          )}
        </div>

        <div
          style={{
            padding: '1rem 1.25rem',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            background: '#fafafa',
          }}
        >
          <button type="button" className="btn-secondary" onClick={onCerrar}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={cantidadPartidas === 0}
            onClick={manejarGuardar}
          >
            <Check size={16} />
            <span>Cargar {cantidadPartidas} partidas</span>
          </button>
        </div>
      </div>
    </div>
  );
};
