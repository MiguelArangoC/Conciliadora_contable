import React, { useState, useRef } from 'react';
import { FormatoNumero, OrigenPartida } from '../../motor/tipos';
import {
  contarFilasDeDatos,
  detectarSiEsEncabezado,
  inferirMapeoColumnas,
  MapeoColumnas,
} from '../../motor/lector';
import { leerArchivoContable, ResultadoLecturaArchivo } from '../lectorArchivo';
import { SelectorMapeoYPrevia } from './SelectorMapeoYPrevia';
import { X, Check, Upload, FileSpreadsheet, AlertCircle } from 'lucide-react';

interface DialogoCargarArchivoProps {
  readonly origen: OrigenPartida;
  readonly formatoNumero: FormatoNumero;
  readonly onCerrar: () => void;
  readonly onCargar: (
    filas: readonly (readonly string[])[],
    mapeo?: MapeoColumnas
  ) => void;
}

const MAPEO_INICIAL: MapeoColumnas = {
  indiceColumnaFecha: 0,
  indiceColumnaValor: 1,
  indiceColumnaDescripcion: 2,
  tieneEncabezado: true,
};

export const DialogoCargarArchivo: React.FC<DialogoCargarArchivoProps> = ({
  origen,
  formatoNumero,
  onCerrar,
  onCargar,
}) => {
  const [lectura, setLectura] = useState<ResultadoLecturaArchivo | undefined>(undefined);
  const [indiceHoja, setIndiceHoja] = useState(0);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const [mostrarMapeo, setMostrarMapeo] = useState(false);
  const [mapeoManual, setMapeoManual] = useState<MapeoColumnas>(MAPEO_INICIAL);

  const inputRef = useRef<HTMLInputElement>(null);
  const tituloLado = origen === 'auxiliar' ? 'Auxiliar Contable' : 'Extracto Bancario';

  const procesarArchivo = async (archivo: File) => {
    setError('');
    setCargando(true);
    try {
      const resultado = await leerArchivoContable(archivo, formatoNumero);
      setLectura(resultado);
      setIndiceHoja(0);
      const filas = resultado.hojas[0]?.filas ?? [];
      const tieneEncabezado = detectarSiEsEncabezado(filas[0] ?? []);
      setMapeoManual({ ...inferirMapeoColumnas(filas, tieneEncabezado), tieneEncabezado });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo leer el archivo seleccionado.'
      );
    } finally {
      setCargando(false);
    }
  };

  const hojaActual = lectura?.hojas[indiceHoja];
  const filasActuales = hojaActual?.filas ?? [];
  const filasMuestra = filasActuales.slice(0, 5);
  const maxColumnas = Math.max(...filasMuestra.map((fila) => fila.length), 3);
  const tieneEncabezado = detectarSiEsEncabezado(filasActuales[0] ?? []);
  const mapeoDetectado = inferirMapeoColumnas(filasActuales, tieneEncabezado);
  const mapeo = mostrarMapeo
    ? mapeoManual
    : { ...mapeoDetectado, tieneEncabezado };
  const cantidadFilasDatos = contarFilasDeDatos(filasActuales.length, mapeo.tieneEncabezado);

  const confirmarCarga = () => {
    if (!hojaActual || filasActuales.length === 0) return;
    onCargar(filasActuales, mapeo);
    onCerrar();
  };

  const selectorHoja =
    lectura && lectura.hojas.length > 1 ? (
      <label style={{ fontSize: '0.8rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        Hoja:
        <select
          className="campo-select"
          value={indiceHoja}
          onChange={(evento) => {
            setIndiceHoja(Number(evento.target.value));
            setMostrarMapeo(false);
          }}
        >
          {lectura.hojas.map((hoja, indice) => (
            <option key={hoja.nombre} value={indice}>
              {hoja.nombre} ({hoja.filas.length} filas)
            </option>
          ))}
        </select>
      </label>
    ) : undefined;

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
          maxWidth: '700px',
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
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileSpreadsheet size={20} color="#0284c7" />
            <span>Cargar archivo Excel / CSV en {tituloLado}</span>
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
          <div
            onDragOver={(evento) => {
              evento.preventDefault();
              setArrastrando(true);
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(evento) => {
              evento.preventDefault();
              setArrastrando(false);
              const archivo = evento.dataTransfer.files[0];
              if (archivo) {
                void procesarArchivo(archivo);
              }
            }}
            onClick={() => inputRef.current?.click()}
            style={{
              border: `2px dashed ${arrastrando ? '#0284c7' : '#cbd5e1'}`,
              backgroundColor: arrastrando ? '#f0f9ff' : '#f8fafc',
              borderRadius: '10px',
              padding: '1.75rem 1rem',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.csv,.tsv,.txt"
              style={{ display: 'none' }}
              onChange={(evento) => {
                const archivo = evento.target.files?.[0];
                if (archivo) {
                  void procesarArchivo(archivo);
                }
              }}
            />
            <Upload size={28} color="#0284c7" style={{ margin: '0 auto 0.5rem auto' }} />
            <p style={{ fontWeight: 600, fontSize: '0.95rem', color: '#0f172a' }}>
              {cargando
                ? 'Leyendo archivo...'
                : lectura
                  ? `Archivo cargado: ${lectura.nombreArchivo} (clic para cambiar)`
                  : 'Haz clic para seleccionar o arrastra tu archivo aquí'}
            </p>
            <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.25rem' }}>
              Soporta libros de Excel (.xlsx), CSV (.csv) y texto tabulado (.tsv, .txt)
            </p>
          </div>

          {error && (
            <div
              role="alert"
              style={{
                padding: '0.75rem 1rem',
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '8px',
                color: '#991b1b',
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {lectura && hojaActual && (
            <SelectorMapeoYPrevia
              filasMuestra={filasMuestra}
              maxColumnas={maxColumnas}
              mostrarMapeo={mostrarMapeo}
              onToggleMapeo={() => {
                if (!mostrarMapeo) {
                  setMapeoManual({ ...mapeoDetectado, tieneEncabezado });
                }
                setMostrarMapeo(!mostrarMapeo);
              }}
              mapeo={mapeo}
              onChangeMapeo={(nuevoMapeo) => {
                setMapeoManual(
                  nuevoMapeo.indiceColumnaValor !== mapeo.indiceColumnaValor
                    ? { ...nuevoMapeo, indiceColumnaDebito: undefined, indiceColumnaCredito: undefined }
                    : nuevoMapeo
                );
              }}
              resumenConteo={`${filasActuales.length} filas detectadas`}
              selectorExtra={selectorHoja}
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
            disabled={!hojaActual || cantidadFilasDatos === 0}
            onClick={confirmarCarga}
          >
            <Check size={16} />
            <span>Cargar {cantidadFilasDatos} filas</span>
          </button>
        </div>
      </div>
    </div>
  );
};
