import React, { useState } from 'react';
import { useApp } from '../../estado/AppContext';
import {
  ConfiguracionConciliacion,
  FormatoFecha,
  FormatoNumero,
  ModoSigno,
} from '../../motor/tipos';
import { Download, Upload, Plus, Trash2, Sliders, ShieldCheck } from 'lucide-react';

export const VistaAjustes: React.FC = () => {
  const { estado, dispatch } = useApp();
  const { configuracion } = estado;
  const [nuevaPalabraClave, setNuevaPalabraClave] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  const notificarGuardado = (texto: string) => {
    setMensajeExito(texto);
    setTimeout(() => setMensajeExito(''), 2500);
  };

  const actualizarConfig = (parcial: Partial<ConfiguracionConciliacion>) => {
    dispatch({ type: 'ACTUALIZAR_CONFIGURACION', payload: parcial });
    notificarGuardado('Ajustes guardados automáticamente en el navegador.');
  };

  const agregarPalabraClave = () => {
    const limpia = nuevaPalabraClave.trim().toLowerCase();
    if (!limpia) return;
    if (configuracion.palabrasClaveCargos.includes(limpia)) return;

    const actualizadas = [...configuracion.palabrasClaveCargos, limpia];
    actualizarConfig({ palabrasClaveCargos: actualizadas });
    setNuevaPalabraClave('');
  };

  const removerPalabraClave = (palabra: string) => {
    const actualizadas = configuracion.palabrasClaveCargos.filter((p) => p !== palabra);
    actualizarConfig({ palabrasClaveCargos: actualizadas });
  };

  const exportarAjustesJSON = () => {
    const jsonStr = JSON.stringify(configuracion, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ajustes_conciliadora.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importarAjustesJSON = (evento: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = evento.target.files?.[0];
    if (!archivo) return;

    const lector = new FileReader();
    lector.onload = (e) => {
      try {
        const contenido = e.target?.result as string;
        const configImportada = JSON.parse(contenido) as ConfiguracionConciliacion;
        dispatch({ type: 'IMPORTAR_CONFIGURACION', payload: configImportada });
        notificarGuardado('Configuración importada exitosamente.');
      } catch {
        alert('El archivo seleccionado no tiene un formato JSON válido.');
      }
    };
    lector.readAsText(archivo);
  };

  return (
    <div className="pantalla-contenedor">
      <div className="pantalla-header">
        <div>
          <h2 className="pantalla-titulo">Ajustes y Reglas de Conciliación</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '0.2rem' }}>
            Personaliza la tolerancia de fechas, signos contables y reglas de comisiones bancarias.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          {mensajeExito && (
            <span style={{ fontSize: '0.85rem', color: '#059669', fontWeight: 600 }}>
              ✓ {mensajeExito}
            </span>
          )}

          <label className="btn-secondary" style={{ cursor: 'pointer' }} title="Cargar archivo JSON">
            <Upload size={14} />
            <span>Importar JSON</span>
            <input
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={importarAjustesJSON}
            />
          </label>

          <button
            type="button"
            className="btn-primary"
            onClick={exportarAjustesJSON}
            title="Compartir estos ajustes con los demás auxiliares y la contadora"
          >
            <Download size={14} />
            <span>Exportar JSON</span>
          </button>
        </div>
      </div>

      <div className="ajustes-grid">
        {/* Tarjeta 1: Motor y Signos */}
        <div className="ajustes-card">
          <h3 className="ajustes-card-titulo">
            <Sliders size={18} color="#0284c7" />
            <span>Signos y Tolerancia (S1, S5)</span>
          </h3>
          <p className="ajustes-card-desc">
            Define cómo se comparan los signos y el margen de desfase de fechas entre libros y extractos.
          </p>

          <div className="campo-grupo">
            <label className="campo-label" htmlFor="modo-signo">
              Modo de Signo (Signos Espejo)
            </label>
            <select
              id="modo-signo"
              className="campo-select"
              value={configuracion.modoSigno}
              onChange={(e) => actualizarConfig({ modoSigno: e.target.value as ModoSigno })}
            >
              <option value="normal">Normal (Mismo signo en ambos lados)</option>
              <option value="invertido">
                Invertido / Espejo (-1 en extracto: egreso negativo en libros concilia con positivo en extracto)
              </option>
            </select>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
              En Invertido, un débito de -$500.000 en libros concilia con +$500.000 en extracto.
            </span>
          </div>

          <div className="campo-grupo">
            <label className="campo-label" htmlFor="tolerancia-dias">
              Tolerancia de Fecha (en días)
            </label>
            <input
              id="tolerancia-dias"
              type="number"
              min="0"
              max="60"
              className="campo-input"
              value={configuracion.toleranciaDias}
              onChange={(e) =>
                actualizarConfig({ toleranciaDias: Math.max(0, Number(e.target.value) || 0) })
              }
            />
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
              0 exige fecha idéntica. Por defecto: ±5 días (S5).
            </span>
          </div>
        </div>

        {/* Tarjeta 2: Formatos de Números y Fechas */}
        <div className="ajustes-card">
          <h3 className="ajustes-card-titulo">
            <ShieldCheck size={18} color="#0284c7" />
            <span>Formatos de Lectura (S4)</span>
          </h3>
          <p className="ajustes-card-desc">
            Controla cómo el normalizador interpreta separadores de miles, decimales y orden de fechas.
          </p>

          <div className="campo-grupo">
            <label className="campo-label" htmlFor="formato-numero">
              Separador Numérico y Moneda
            </label>
            <select
              id="formato-numero"
              className="campo-select"
              value={configuracion.formatoNumero}
              onChange={(e) =>
                actualizarConfig({ formatoNumero: e.target.value as FormatoNumero })
              }
            >
              <option value="es-CO">Colombia / Latinoamérica (1.234,56)</option>
              <option value="en-US">Internacional / Anglosajón (1,234.56)</option>
              <option value="auto">Auto-detección inteligente</option>
            </select>
          </div>

          <div className="campo-grupo">
            <label className="campo-label" htmlFor="formato-fecha">
              Orden de Fechas
            </label>
            <select
              id="formato-fecha"
              className="campo-select"
              value={configuracion.formatoFecha}
              onChange={(e) =>
                actualizarConfig({ formatoFecha: e.target.value as FormatoFecha })
              }
            >
              <option value="DD/MM/AAAA">Día / Mes / Año (DD/MM/AAAA) - Estándar CO</option>
              <option value="MM/DD/AAAA">Mes / Día / Año (MM/DD/AAAA)</option>
              <option value="AAAA-MM-DD">Año-Mes-Día (ISO)</option>
            </select>
          </div>
        </div>

        {/* Tarjeta 3: Cargos Bancarios */}
        <div className="ajustes-card" style={{ gridColumn: '1 / -1' }}>
          <h3 className="ajustes-card-titulo">
            <span>Palabras Clave de Cargos Bancarios (S3, RF-15)</span>
          </h3>
          <p className="ajustes-card-desc">
            Las partidas en el extracto cuya descripción contenga cualquiera de estos términos se clasificarán como "Probable cargo bancario" en la pestaña de No Emparejados.
          </p>

          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', maxWidth: '500px' }}>
            <input
              type="text"
              className="campo-input"
              placeholder="Ej: impoconsumo, cuota de tarjeta..."
              value={nuevaPalabraClave}
              onChange={(e) => setNuevaPalabraClave(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && agregarPalabraClave()}
            />
            <button type="button" className="btn-primary" onClick={agregarPalabraClave}>
              <Plus size={16} />
              <span>Agregar</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {configuracion.palabrasClaveCargos.map((palabra) => (
              <span
                key={palabra}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.35rem 0.75rem',
                  backgroundColor: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  borderRadius: '9999px',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                }}
              >
                <span>{palabra}</span>
                <button
                  type="button"
                  onClick={() => removerPalabraClave(palabra)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#94a3b8',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                  title="Eliminar palabra clave"
                >
                  <Trash2 size={13} color="#ef4444" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
