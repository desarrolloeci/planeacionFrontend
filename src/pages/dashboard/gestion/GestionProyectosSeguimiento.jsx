import axios from 'axios';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router';
import React, { useEffect, useState } from 'react';
import { getStorage, setStorage } from 'minimal-shared/utils';
import { Eye, Lock, Unlock, CloseCircle } from 'iconsax-react';

import {
  Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, Paper, IconButton, TextField,
  MenuItem, Grid, Box, Select, Button,
  Snackbar, Alert, CircularProgress
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { DashboardContent } from 'src/layouts/dashboard';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import SeguimientoFechas from './SeguimientoFechas';
import { API_BASE_URL } from 'src/config/api';

const planes = JSON.parse(getStorage("planesList") || "[]");
const unidades = JSON.parse(getStorage("unidadesList") || "[]");
const estados = JSON.parse(getStorage("estadosGenList") || "[]");
const usuario = JSON.parse(getStorage("user") || "{}");
const esGestionador = usuario?.perfil === 'Gestionador';

const parseFechaLocal = (fechaValor, finDeDia = false) => {
  if (!fechaValor) return null;
  const soloFecha = String(fechaValor).split('T')[0];
  return new Date(`${soloFecha}T${finDeDia ? '23:59:59' : '00:00:00'}`);
};

const normalizarFechaConfig = (f) => ({
  id: f.id,
  feciniseg: parseFechaLocal(f.id?.feciniseg ?? f.feciniseg, false),
  fecfinseg: parseFechaLocal(f.fecfinseg, true),
  fechainiodi: parseFechaLocal(f.fechainiodi, false),
  fechafinodi: parseFechaLocal(f.fechafinodi, true),
  flag: Number(f.id?.flag ?? f.flag ?? 0)
});

const GestionProyectosSeguimiento = () => {
  const navigate = useNavigate();
  const [proyectos, setProyectos] = useState([]);
  const [seguimientosList, setSeguimientosList] = useState([]);
  const [order, setOrder] = useState('desc');
  const [orderBy, setOrderBy] = useState('idproyecto');
  const [fechaActiva, setFechaActiva] = useState(true);
  const [iniciandoId, setIniciandoId] = useState(null);

  const [filtros, setFiltros] = useState({
    nombrepr: '', idplan: '', idproyecto: '',
    unidadejecutora: '', fechacrea: '', estadoSegu: ''
  });
  const [criterios, setCriterios] = useState({ ...filtros });
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    cargarSeguimientosDesdeAPI();
  }, []);

  const cargarSeguimientosDesdeAPI = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/seguimientos`);
      const data = await res.json();
      setSeguimientosList(data);
      setStorage("seguimientosList", JSON.stringify(data));
      await validarFechasSeguimiento();
    } catch (error) {
      console.error("Error cargando seguimientos desde API:", error);
      await validarFechasSeguimiento();
    } finally {
      setLoading(false);
    }
  };

  const validarFechasSeguimiento = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/fechaseguimiento`);
      const fechasRaw = await response.json();
      const fechasNormalizadas = fechasRaw
        .map(normalizarFechaConfig)
        .sort((a, b) => dayjs(b.fechainiodi).diff(dayjs(a.fechainiodi)));

      const fechaHoy = new Date();
      const fechaValida = fechasNormalizadas.find(f =>
        f.flag === 1 &&
        f.feciniseg &&
        f.fecfinseg &&
        fechaHoy >= f.feciniseg &&
        fechaHoy <= f.fecfinseg
      );

      if (!fechaValida && esGestionador) {
        setFechaActiva(false);
        setProyectos([]);
      } else {
        setFechaActiva(true);
        await cargarProyectosDesdeAPI(fechasNormalizadas);
      }
    } catch (error) {
      console.error("Error validando fechas de seguimiento:", error);
      setFechaActiva(!esGestionador);
      await cargarProyectosDesdeAPI([]);
    }
  };

  const cargarProyectosDesdeAPI = async (fechasPreCargadas = null) => {
    setLoading(true);
    try {
      let fechasNormalizadas = fechasPreCargadas;

      if (!fechasNormalizadas) {
        const resFechas = await fetch(`${API_BASE_URL}/fechaseguimiento`);
        const fechasRaw = await resFechas.json();
        fechasNormalizadas = fechasRaw
          .map(normalizarFechaConfig)
          .sort((a, b) => dayjs(b.fechainiodi).diff(dayjs(a.fechainiodi)));
      }

      const fechaActivaObj = fechasNormalizadas.find(f => f.flag === 1);
      const fecha_ini_seg = fechaActivaObj?.feciniseg || null;
      const fecha_fin_seg = fechaActivaObj?.fecfinseg || null;

      const estadosF = [5];
      const response = await fetch(`${API_BASE_URL}/proyectos/filtrar-estados`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(estadosF)
      });

      const data = await response.json();
      let data2 = [];

      for (const element of data) {
        if (Number(element.estadopr) !== 1) {
          let seguimientosProyecto = [];
          try {
            const resSeg = await fetch(`${API_BASE_URL}/seguimientos/proyecto/${element.idproyecto}`);
            if (resSeg.ok) {
              seguimientosProyecto = await resSeg.json();
            }
          } catch (error) {
            console.error(`Error consultando seguimientos del proyecto ${element.idproyecto}:`, error);
          }

          let estadoSegu = "iniciar seguimiento";
          let idSeg = null;

          if (fecha_ini_seg && fecha_fin_seg && Array.isArray(seguimientosProyecto)) {
            const seguimientoActual = seguimientosProyecto
              .sort((a, b) => Number(b.idseguimiento) - Number(a.idseguimiento))
              .find(item => {
                const fechaItem = parseFechaLocal(item.fechaseg, false);
                return fechaItem && fechaItem >= fecha_ini_seg && fechaItem <= fecha_fin_seg;
              });

            if (seguimientoActual) {
              estadoSegu = String(seguimientoActual.estadoSegu) === "1"
                ? "continuar seguimiento"
                : "seguimiento realizado";
              idSeg = seguimientoActual.idseguimiento;
            }
          }

          const proyecto = {
            idproyecto: element.idproyecto,
            nombrepr: element.nombrepr,
            idplan: element.idplan,
            unidadejecutora: element.unidadejecutora,
            estado: element.estadopr,
            fechacrea: element.fechacrea,
            estadoSegu,
            idSeg,
            ccdirectorpr: element.ccdirectorpr,
            ccresponsablepr: element.ccresponsablepr
          };

          data2.push(proyecto);
        }
      }

      if (esGestionador) {
        const userId = String(usuario.id || '').trim();
        data2 = data2.filter(
          p => String(p.ccdirectorpr || '').trim() === userId || String(p.ccresponsablepr || '').trim() === userId
        );
      }

      data2.sort((a, b) => a.idproyecto - b.idproyecto);
      setProyectos(data2);
    } catch (error) {
      console.error("Error al cargar proyectos desde la API:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFiltros({ ...filtros, [name]: value });
    setPage(0);
  };

  const aplicarFiltros = () => {
    setCriterios({ ...filtros });
    setPage(0);
  };

  const limpiarFiltros = () => {
    const vacios = { idproyecto: '', nombrepr: '', idplan: '', unidadejecutora: '', estadoSegu: '', fechacrea: '' };
    setFiltros(vacios);
    setCriterios(vacios);
    setPage(0);
  };

  const proyectosFiltrados = proyectos.filter(p =>
    (!criterios.idproyecto || String(p.idproyecto).includes(criterios.idproyecto)) &&
    (!criterios.nombrepr || p.nombrepr?.toLowerCase().includes(criterios.nombrepr?.toLowerCase())) &&
    (!criterios.idplan || String(p.idplan) === String(criterios.idplan)) &&
    (!criterios.unidadejecutora || String(p.unidadejecutora) === String(criterios.unidadejecutora)) &&
    (!criterios.fechacrea ||
      (p.fechacrea && String(p.fechacrea).split('T')[0] === criterios.fechacrea)
    ) &&
    (!criterios.estadoSegu || p.estadoSegu.toLowerCase() === criterios.estadoSegu?.toLowerCase())
  );

  console.log(proyectosFiltrados)

  const sortComparator = (a, b, key) => {
    if (!a[key]) return 1;
    if (!b[key]) return -1;
    return a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0;
  };

  const sortedProyectos = [...proyectosFiltrados].sort((a, b) =>
    order === 'asc' ? sortComparator(a, b, orderBy) : -sortComparator(a, b, orderBy)
  );

  const renderEstadoSeg = (proyecto) => {
    let color = 'inherit';
    let clickHandler = () => { };
    const estaIniciando = iniciandoId === proyecto.idproyecto;

    switch (proyecto?.estadoSegu?.toLowerCase()) {
      case 'iniciar seguimiento':
        color = 'red';
        clickHandler = () => !estaIniciando && iniciarSeguimiento(proyecto);
        break;
      case 'continuar seguimiento':
        color = '#EAB308';
        clickHandler = () => continuarSeguimiento(proyecto);
        break;
      case 'seguimiento realizado':
        color = 'green';
        clickHandler = () => seguimientoRealizado(proyecto);
        break;
      default:
        color = 'inherit';
        break;
    }

    return (
      <TableCell>
        <a
          style={{
            color,
            cursor: estaIniciando ? 'wait' : 'pointer',
            textDecoration: 'underline',
            opacity: estaIniciando ? 0.6 : 1
          }}
          onClick={clickHandler}
        >
          {estaIniciando ? 'Iniciando...' : proyecto.estadoSegu}
        </a>
      </TableCell>
    );
  };

  const iniciarSeguimiento = async (proyecto) => {
    setIniciandoId(proyecto.idproyecto);
    try {
      const response = await fetch(`${API_BASE_URL}/seguimientos?proy=${encodeURIComponent(proyecto.idproyecto)}`, {
        method: 'POST',
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || `Error ${response.status} al iniciar seguimiento`);
      }

      setSnackbar({
        open: true,
        message: `Seguimiento iniciado correctamente para el proyecto ${proyecto.idproyecto}`,
        severity: 'success'
      });

      await cargarSeguimientosDesdeAPI();
    } catch (error) {
      console.error('Error creando seguimiento:', error);
      setSnackbar({
        open: true,
        message: `No se pudo iniciar seguimiento (ID ${proyecto.idproyecto}): ${error.message}`,
        severity: 'error'
      });
    } finally {
      setIniciandoId(null);
    }
  };

  const continuarSeguimiento = (proyecto) => {
    setStorage("proyectoParaEditar", JSON.stringify(proyecto));
    setStorage("seguimientoTerminado", 2);
    navigate(paths.dashboard.gestion.formularioSeguimiento);
  };

  const seguimientoRealizado = (proyecto) => {
    setStorage("proyectoParaEditar", JSON.stringify(proyecto));
    setStorage("seguimientoTerminado", 1);
    navigate(paths.dashboard.gestion.formularioSeguimiento);
  };

  const cambiarASeguimientoTerminado = async (proyecto) => {
    if (!window.confirm("¿Deseas cambiar el seguimiento a TERMINADO?")) return;

    try {
      const seguimientoRes = await axios.get(`${API_BASE_URL}/seguimientos/${proyecto.idSeg}`);
      const seguimiento = seguimientoRes.data;
      const actualizado = { ...seguimiento, estadoSegu: "2" };

      await axios.put(`${API_BASE_URL}/seguimientos/${proyecto.idSeg}`, actualizado);

      setSnackbar({ open: true, message: 'Seguimiento cambiado a TERMINADO', severity: 'success' });
      await cargarSeguimientosDesdeAPI();
    } catch (error) {
      setSnackbar({ open: true, message: 'Error al cambiar a TERMINADO', severity: 'error' });
      console.error(error);
    }
  };

  const cambiarAContinuarSeguimiento = async (proyecto) => {
    if (!window.confirm("¿Deseas cambiar el seguimiento a CONTINUAR?")) return;

    try {
      const seguimientoRes = await axios.get(`${API_BASE_URL}/seguimientos/${proyecto.idSeg}`);
      const seguimiento = seguimientoRes.data;
      const actualizado = { ...seguimiento, estadoSegu: "1" };

      await axios.put(`${API_BASE_URL}/seguimientos/${proyecto.idSeg}`, actualizado);

      setSnackbar({ open: true, message: 'Seguimiento cambiado a CONTINUAR', severity: 'success' });
      await cargarSeguimientosDesdeAPI();
    } catch (error) {
      setSnackbar({ open: true, message: 'Error al cambiar a CONTINUAR', severity: 'error' });
      console.error(error);
    }
  };

  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Seguimiento de proyectos"
        links={[
          { name: 'Dashboard', href: paths.dashboard.root },
          { name: 'Seguimiento de proyectos' }
        ]}
        sx={{ mb: { xs: 3, md: 5 } }}
      />

      {!fechaActiva && esGestionador ? (
        <Paper sx={{ p: 3, textAlign: 'center', color: 'red', fontWeight: 'bold' }}>
          No hay fecha activa para hacer seguimientos
        </Paper>
      ) : (
        <Paper sx={{ width: '100%', p: 2 }}>
          <Paper sx={{ p: 2, mb: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={2}>
                <TextField
                  label="ID Proyecto"
                  name="idproyecto"
                  value={filtros.idproyecto}
                  onChange={handleFilterChange}
                  size="small"
                  fullWidth
                />
              </Grid>

              <Grid item xs={12} sm={3}>
                <TextField
                  label="Nombre"
                  name="nombrepr"
                  value={filtros.nombrepr}
                  onChange={handleFilterChange}
                  size="small"
                  fullWidth
                />
              </Grid>

              <Grid item xs={12} sm={2}>
                <Select
                  name="idplan"
                  value={filtros.idplan}
                  onChange={handleFilterChange}
                  size="small"
                  displayEmpty
                  fullWidth
                >
                  <MenuItem value="">Todos los planes</MenuItem>
                  {planes.map((p) => (
                    <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
                  ))}
                </Select>
              </Grid>

              <Grid item xs={12} sm={2}>
                <Select
                  name="unidadejecutora"
                  value={filtros.unidadejecutora}
                  onChange={handleFilterChange}
                  size="small"
                  displayEmpty
                  fullWidth
                >
                  <MenuItem value="">Todas las unidades</MenuItem>
                  {unidades.map((u) => (
                    <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>
                  ))}
                </Select>
              </Grid>

              <Grid item xs={12} sm={2}>
                <Select
                  name="estadoSegu"
                  value={filtros.estadoSegu || ''}
                  onChange={handleFilterChange}
                  size="small"
                  displayEmpty
                  fullWidth
                >
                  <MenuItem value="">Todos los seguimientos</MenuItem>
                  <MenuItem value="iniciar seguimiento">Iniciar seguimiento</MenuItem>
                  <MenuItem value="continuar seguimiento">Continuar seguimiento</MenuItem>
                  <MenuItem value="seguimiento realizado">Seguimiento realizado</MenuItem>
                </Select>
              </Grid>

              <Grid item xs={12} sm={2}>
                <TextField
                  label="Fecha creación"
                  name="fechacrea"
                  value={filtros.fechacrea}
                  onChange={handleFilterChange}
                  size="small"
                  type="date"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={3}>
                <Box display="flex" gap={1}>
                  <Button variant="contained" color="primary" onClick={aplicarFiltros} fullWidth>
                    Filtrar
                  </Button>
                  <Button variant="outlined" onClick={limpiarFiltros} fullWidth>
                    Limpiar
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Paper>

          <TableContainer>
            <Table stickyHeader>
              <TableHead>
                <TableRow>
                  {["ID", "Nombre", "Plan", "Unidad Ejecutora", "Estado", "Fecha de Creación", "Detalle", "Seguimiento"]
                    .map(label => (
                      <TableCell key={label}>{label}</TableCell>
                    ))}
                  {!esGestionador && <TableCell>Acceso</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={esGestionador ? 8 : 9} align="center">
                      <CircularProgress size={30} />
                    </TableCell>
                  </TableRow>
                ) : sortedProyectos.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((proyecto) => (
                  <TableRow key={proyecto.idproyecto} hover>
                    <TableCell>{proyecto.idproyecto}</TableCell>
                    <TableCell>{proyecto.nombrepr}</TableCell>
                    <TableCell>{planes.find(p => String(p.id) === String(proyecto.idplan))?.name || 'N/A'}</TableCell>
                    <TableCell>{unidades.find(u => String(u.id) === String(proyecto.unidadejecutora))?.name || 'N/A'}</TableCell>
                    <TableCell>{estados.find(e => String(e.id) === String(proyecto.estado))?.name || 'N/A'}</TableCell>
                    <TableCell>{proyecto.fechacrea ? new Date(proyecto.fechacrea).toLocaleDateString('es-CO') : '-'}</TableCell>
                    <TableCell>
                      <IconButton color="secondary" onClick={() => {
                        setStorage("proyectoParaEditar", JSON.stringify(proyecto));
                        navigate(paths.dashboard.gestion.detalleSeguimiento);
                      }}>
                        <Eye size={20} variant="Bold" />
                      </IconButton>
                    </TableCell>
                    {renderEstadoSeg(proyecto)}
                    {!esGestionador && (
                      <TableCell>
                        {proyecto.estadoSegu?.toLowerCase() === 'iniciar seguimiento' && (
                          <IconButton disabled>
                            <CloseCircle size={20} variant="Bold" color="gray" />
                          </IconButton>
                        )}
                        {proyecto.estadoSegu?.toLowerCase() === 'continuar seguimiento' && (
                          <IconButton color="gray" onClick={() => cambiarASeguimientoTerminado(proyecto)}>
                            <Lock size={20} variant="Bold" />
                          </IconButton>
                        )}
                        {proyecto.estadoSegu?.toLowerCase() === 'seguimiento realizado' && (
                          <IconButton color="gray" onClick={() => cambiarAContinuarSeguimiento(proyecto)}>
                            <Unlock size={20} variant="Bold" />
                          </IconButton>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {!loading && proyectosFiltrados.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={esGestionador ? 8 : 9} align="center">No se encontraron proyectos</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <TablePagination
              component="div"
              count={sortedProyectos.length}
              page={page}
              onPageChange={(event, newPage) => setPage(newPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(event) => {
                setRowsPerPage(parseInt(event.target.value, 10));
                setPage(0);
              }}
              labelRowsPerPage="Filas por página"
            />
          </TableContainer>
        </Paper>
      )}

      {!esGestionador && <SeguimientoFechas onFechaActualizada={cargarSeguimientosDesdeAPI} />}

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar({ ...snackbar, open: false })}>
        <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </DashboardContent>
  );
};

export default GestionProyectosSeguimiento;