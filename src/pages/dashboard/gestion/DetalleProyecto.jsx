import { API_BASE_URL } from 'src/config/api';
import jsPDF from 'jspdf';
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import html2canvas from 'html2canvas';
import autoTable from 'jspdf-autotable';
import { useNavigate } from 'react-router';
import React, { useEffect, useState } from 'react';
import { ArrowDown2, ArrowLeft, DocumentDownload, Trash } from 'iconsax-react';
import { getStorage, getStorage as getStorageValue } from 'minimal-shared/utils';

import {
    Accordion,
    AccordionSummary,
    AccordionDetails,
    Modal,
    IconButton,
    TableContainer,
    Divider
} from '@mui/material';
import {
    Document,
    Packer,
    Paragraph,
    TextRun,

    Table as WTable,
    TableRow as WTableRow,
    TableCell as WTableCell,

    WidthType,
    BorderStyle,
    AlignmentType,
    VerticalAlign,
    HeadingLevel
} from "docx";
import { Box, Typography, Grid, Paper, Button, Collapse, TableRow, Table, TableHead, TableCell, TableBody } from '@mui/material';

import { paths } from 'src/routes/paths';

import sniesLocal from 'src/assets/data/snies.json';
import { DashboardContent } from 'src/layouts/dashboard';
import responsablesLocal from 'src/assets/data/responsables.json';

import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import DetalleActividad from './DetalleActividad';
import AccionesAdministrador from './AccionesAdministrador';
import EjecucionPresupuestal from './EjecucionPresupuestal';
import SeguimientoMetasTerminado from './SeguimientoMetasTerminado';
import SeguimientoGeneralTerminado from './SeguimientoGeneralTerminado';
import SeguimientoActividadesTerminado from './SeguimientoActividadesTerminado';
import { toast } from 'sonner';

export default function DetalleProyecto() {

    const rojoHeader = '#8B0000';
    const rojoTotal = '#7A0000';
    const grisFila = '#F7F7F7';

    const [openDetallesActividad, setOpenDetallesActividad] = useState({});
    const rubros = JSON.parse(getStorage("rubrosList"));

    const [modalOpen, setModalOpen] = useState(false);
    const [modalResumenOpen, setModalResumenOpen] = useState(false);
    const [modalResumen, setModalResumen] = useState(false);
    const [modalPresupuestoPlaneadoOpen, setModalPresupuestoPlaneadoOpen] = useState(false);

    const [dedicaciones, setDedicaciones] = useState();
    const [erogaciones, setErogaciones] = useState();
    const [indicadoresAct, setIndicadoresAct] = useState();

    const [seguimientoSeleccionado, setSeguimientoSeleccionado] = useState(null);

    const seguimientosList = JSON.parse(getStorage("seguimientosList") || "[]");
    const handleOpenModal = (seguimiento) => {
        setSeguimientoSeleccionado(seguimiento);
        setModalOpen(true);
    };

    const handleCloseModal = () => {
        setModalOpen(false);
        setSeguimientoSeleccionado(null);
    };

    const getEstadoResumen = (estadoseg) => (
        estadoseg === 2 ? 'Terminado' : 'Incompleto'
    );

    const usuario = JSON.parse(getStorage("user"));
    const esGestionador = usuario?.perfil === 'Gestionador';

    const API_URL = `${API_BASE_URL}/proyectos`;

    const cargarDetalleActividad = async (idactividad) => {
        try {
            const resPersonal = await fetch(`${API_BASE_URL}/personal/actividad/${idactividad}`);
            const personalList = await resPersonal.json();

            const personalConDatos = await Promise.all(
                personalList.map(async (p) => {
                    const resHoras = await fetch(
                        `${API_BASE_URL}/horas-personal/personal/${p.idpersonal}`
                    );
                    const horasList = await resHoras.json();

                    const resDedicacion = await fetch(
                        `${API_BASE_URL}/dedicacion-semanal/actividad/${idactividad}/personal/${p.idpersonal}`
                    );
                    const dedicacionList = await resDedicacion.json();

                    return {
                        ...p,
                        horas: horasList || [],
                        dedicaciones: dedicacionList || [],
                    };
                })
            );

            const resErog = await fetch(`${API_BASE_URL}/erogacion-pl/actividad/${idactividad}`);
            const erogList = await resErog.json();


            const resInd = await fetch(`${API_BASE_URL}/indicadores/actividad/${idactividad}`);
            const indList = await resInd.json();

            setDedicaciones(prev => ({ ...prev, [idactividad]: personalConDatos }));
            setErogaciones(prev => ({ ...prev, [idactividad]: erogList }));
            setIndicadoresAct(prev => ({ ...prev, [idactividad]: indList }));

        } catch (error) {
            console.error('Error cargando detalle actividad', error);
        }
    };

    const fetchProyecto = async (id) => {
        const response = await fetch(`${API_URL}/${id}`);

        if (!response.ok) throw new Error("Error al obtener el proyecto");
        return await response.json();
    };

    const updateProyecto = async (proyectoActualizado) => {
        const response = await fetch(`${API_URL}/${proyectoActualizado.idproyecto}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(proyectoActualizado),
        });
        if (!response.ok) throw new Error("Error al actualizar el proyecto");
        return await response.json();
    };

    const handleIniciarEjecucion = async () => {
        try {
            const proyectoData = await fetchProyecto(proyecto.idproyecto);


            const historialPrevio = proyectoData.observacionadmin || "";


            const fechaHoy = new Date().toLocaleString('es-CO');
            const nuevaEntrada = `[${fechaHoy}] - Sistema: Se ha iniciado la ejecución del proyecto.`;


            const historialActualizado = historialPrevio
                ? `${historialPrevio}\n${nuevaEntrada}`
                : nuevaEntrada;

            const proyectoActualizado = {
                ...proyectoData,
                estadopr: 5,
                observacionadmin: historialActualizado,
            };

            await updateProyecto(proyectoActualizado);
            navigate(-1);
        } catch (error) {
            console.error("Error al iniciar ejecución:", error);
            alert("Hubo un error al iniciar la ejecución del proyecto.");
        }
    };

    const handleFinalizarProyecto = async () => {
        try {
            const proyectoData = await fetchProyecto(proyecto.idproyecto);

            const historialPrevio = proyectoData.observacionadmin || "";
            const fechaHoy = new Date().toLocaleString('es-CO');
            const nuevaEntrada = `[${fechaHoy}] - Sistema: El proyecto ha sido finalizado.`;

            const historialActualizado = historialPrevio
                ? `${historialPrevio}\n${nuevaEntrada}`
                : nuevaEntrada;

            const proyectoActualizado = {
                ...proyectoData,
                estadopr: 6,
                observacionadmin: historialActualizado,
            };

            await updateProyecto(proyectoActualizado);
            navigate(-1);
        } catch (error) {
            console.error("Error al finalizar proyecto:", error);
            alert("Hubo un error al finalizar el proyecto.");
        }
    };

    const handleEnviarODI = async () => {
        try {
            const proyectoData = await fetchProyecto(proyecto.idproyecto);

            const historialPrevio = proyectoData.observacionadmin || "";
            const fechaHoy = new Date().toLocaleString('es-CO');
            const nuevaEntrada = `[${fechaHoy}] - Sistema: Se envía a la ODI para revisión.`;

            const historialActualizado = historialPrevio
                ? `${historialPrevio}\n${nuevaEntrada}`
                : nuevaEntrada;

            const proyectoActualizado = {
                ...proyectoData,
                estadopr: 45,
                observacionadmin: historialActualizado,
            };

            await updateProyecto(proyectoActualizado);
            navigate(-1);
        } catch (error) {
            console.error("Error al actualizar proyecto:", error);
            alert("Hubo un error al actualizar el proyecto.");
        }
    };

    const navigate = useNavigate();

    const handleVolver = () => {
        navigate(-1);
    };

    const [proyecto, setProyecto] = useState(null);
    const [loading, setLoading] = useState(true);
    var sumaErogacion = 0;
    var sumaPersonal = 0;
    var sumaTotal = 0;

    const planes = JSON.parse(getStorage("planesList"))
    const estados = JSON.parse(getStorage("estadosGenList"))
    const [snies, setSnies] = useState([]);
    const unidadejecutora = JSON.parse(getStorage("unidadesList"))
    const [responsables, setResponsables] = useState([]);

    const [archivos, setArchivos] = useState([]);
    const [loadingArchivos, setLoadingArchivos] = useState(true);

    useEffect(() => {
        const fetchArchivosProyecto = async () => {
            if (!proyecto?.idproyecto) return;
            try {
                setLoadingArchivos(true);
                const res = await fetch(`${API_BASE_URL}/archivos`);
                const data = await res.json();
                const archivosProyecto = data.filter(
                    (a) =>
                        String(a.idproyecto) === String(proyecto.idproyecto) &&
                        Number(a.idactividad) === 0 &&
                        Number(a.seguimiento) === 0
                );
                setArchivos(archivosProyecto);
            } catch (error) {
                console.error("Error cargando archivos del proyecto:", error);
            } finally {
                setLoadingArchivos(false);
            }
        };

        fetchArchivosProyecto();
    }, [proyecto?.idproyecto])

    const ejes = JSON.parse(getStorage("ejesList"))

    const fetchResponsables = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/responsables`);
            if (!response.ok) throw new Error("Error al obtener responsables");
            const data = await response.json();
            if (data && data.length > 0) {
                setResponsables(data);
            } else {
                setResponsables(responsablesLocal);
            }
        } catch (error) {
            console.warn("Usando archivo local de responsables:", error);
            setResponsables(responsablesLocal);
        }
    };

    const fetchSnies = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/snies`);
            if (!response.ok) throw new Error("Error al obtener SNIES");
            const data = await response.json();
            if (data && data.length > 0) {
                setSnies(data);
            } else {
                setSnies(sniesLocal);
            }
        } catch (error) {
            console.warn("Usando archivo local de SNIES:", error);
            setSnies(sniesLocal);
        }
    };

    const getNombrePorId = (lista, id) => {
        const encontrado = lista.find(item => item.id === Number(id));
        return encontrado ? encontrado.name : '-';
    };

    const getNombrePorStr = (lista, id) => {
        if (!lista || lista.length === 0 || !id) return '-';
        const encontrado = lista.find(item =>
            String(item.cod_emp).trim() === String(id).trim()
        );
        return encontrado ? encontrado.nombres : '-';
    };

    const getNombrePorSec = (lista, id) => {
        const encontrado = lista.find(item => item.id === Number(id));
        return encontrado ? encontrado.name : '-';
    };

    const [erogacionesPorActividad, setErogacionesPorActividad] = useState({});
    const [dedicacionPorActividad, setDedicacionPorActividad] = useState({});

    const fetchErogaciones = async (idactividad) => {
        try {
            const response = await fetch(`${API_BASE_URL}/erogacion-pl/actividad/${idactividad}`);
            const data = await response.json();
            return data;
        } catch (error) {
            console.error(`Error al obtener erogaciones para actividad ${idactividad}:`, error);
            return [];
        }
    };

    // FUNCIÓN CORREGIDA: Se aplica la lógica desde NuevoProyecto para no perder el 'cantPer'
    const fetchDedicaciones = async (idactividad) => {
        try {
            const resPersonal = await fetch(`${API_BASE_URL}/personal/actividad/${idactividad}`);
            const personalList = await resPersonal.json();

            const personalConDedicacion = await Promise.all(
                personalList.map(async (p) => {
                    try {
                        const resHoras = await fetch(`${API_BASE_URL}/horas-personal/personal/${p.idpersonal}`);
                        const horasList = await resHoras.json();

                        const totalHoras = horasList.reduce(
                            (s, h) => s + (Number(h.horas) || 0), 0
                        );

                        if (totalHoras === 0) return [];

                        const retorno = horasList.map(h => {
                            const horas = Number(h.horas) || 0;
                            const valorprs = Number(p.valorprs) || 0;
                            const cantPer = Number(h.cantPer) || 0;

                            return {
                                agno: h.id.agno,
                                valor: Math.round((horas) * valorprs * cantPer)
                            };
                        });

                        return retorno;

                    } catch (err) {
                        console.error(`Error procesando personal ${p.idpersonal}`, err);
                        return [];
                    }
                })
            );

            const dedicacionPorAnio = {};
            personalConDedicacion.flat().forEach(d => {
                dedicacionPorAnio[d.agno] = (dedicacionPorAnio[d.agno] || 0) + d.valor;
            });

            return Object.entries(dedicacionPorAnio).map(([agno, valor]) => ({
                agno: Number(agno),
                valor
            }));

        } catch (error) {
            console.error(`Error al obtener dedicación para actividad ${idactividad}:`, error);
            return [];
        }
    };

    const toggleDetalleActividad = (idactividad) => {
        setOpenDetallesActividad(prev => ({
            ...prev,
            [idactividad]: !prev[idactividad]
        }));
    };

    const exportarExcel = async () => {
        try {
            const url = `${API_BASE_URL}/reportes/excel/proyecto/${proyecto.idproyecto}`
            const response = await fetch(`${url}`, {
                method: "GET",
                headers: { Accept: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
            });

            if (!response.ok) throw new Error("Error al generar el reporte");

            const blob = await response.blob();
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = "Resumen del proyecto.xlsx";
            link.click();
        } catch (error) {
            console.error(error);
            toast.error("Ocurrió un error generando el reporte");
        } finally {
            console.log("error")
        }
    };

    const getNombreSnies = (lista, codigo) => {
        const encontrado = lista.find(item => Number(item.cod_cco) === Number(codigo));
        return encontrado ? encontrado.nom_cco : '-';
    };

    useEffect(() => {
        fetchResponsables();
        fetchSnies();

        const cargarProyecto = async () => {
            try {
                const data = await JSON.parse(getStorageValue('proyectoParaEditar'));
                if (data !== null) {

                    setProyecto(data);

                    data?.actividades?.forEach(act => {
                        cargarDetalleActividad(act.idactividad);
                    });

                    const erogacionesData = {};
                    for (const act of data.actividades || []) {
                        const erogaciones5 = await fetchErogaciones(act.idactividad);
                        erogacionesData[act.idactividad] = erogaciones5;
                    }

                    setErogacionesPorActividad(erogacionesData);

                    const dedicacionData = {};
                    for (const act of data.actividades || []) {
                        const dedicaciones1 = await fetchDedicaciones(act.idactividad);
                        dedicacionData[act.idactividad] = dedicaciones1;
                    }

                    setDedicacionPorActividad(dedicacionData)
                }
            } catch (error) {
                console.error('Error al cargar el proyecto:', error);
            } finally {
                setLoading(false);
            }
        };

        cargarProyecto();
    }, []);

    const exportarPDF = async () => {
        try {
            const url = `${API_BASE_URL}/reportes/presupuesto/${proyecto.idproyecto}`
            const response = await fetch(`${url}`, {
                method: "GET",
                headers: { Accept: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
            });

            if (!response.ok) throw new Error("Error al generar el reporte");

            const blob = await response.blob();
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = "Resumen del proyecto.xlsx";
            link.click();
        } catch (error) {
            console.error(error);
            toast.error("Ocurrió un error generando el reporte");
        } finally {
            console.log("error")
        }
    };


    if (loading) return <p>Cargando...</p>;
    if (!proyecto) return <p>No se encontró el proyecto.</p>;

    const tdStyle = { border: '1px solid #ccc', padding: '8px' };

    const construirFilasPresupuesto = () => {
        const filas = [];

        Object.entries(erogacionesPorActividad).forEach(([idActividad, erogaciones4]) => {
            const actividad = proyecto.actividades.find(
                a => Number(a.idactividad) === Number(idActividad)
            );

            const rubrosAgrupados = {};

            erogaciones4.forEach(er => {
                if (!rubrosAgrupados[er.rubropl]) {
                    rubrosAgrupados[er.rubropl] = {
                        actividad: actividad?.nombreact || '-',
                        rubro: er.rubropl,
                        valores: {},
                        observacion: er.observacionpl || ''
                    };
                }

                rubrosAgrupados[er.rubropl].valores[er.agno] =
                    (rubrosAgrupados[er.rubropl].valores[er.agno] || 0) + er.valor;
            });

            Object.values(rubrosAgrupados).forEach(r => filas.push(r));
        });

        return filas;
    };

    const exportarExcelPresupuestoRubro = async () => {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Presupuesto por Rubro');

        const years = new Set();
        Object.values(erogacionesPorActividad).forEach(e =>
            e.forEach(r => years.add(r.agno))
        );
        const yearsOrdenados = [...years].sort();

        const totalColumnas = 2 + yearsOrdenados.length + 2;

        const border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' },
        };

        sheet.addRow([]);

        const tituloRow = sheet.addRow(['Detalle del presupuesto por Rubro']);
        sheet.mergeCells(tituloRow.number, 1, tituloRow.number, totalColumnas);
        tituloRow.getCell(1).font = { bold: true, size: 14 };
        tituloRow.getCell(1).alignment = { horizontal: 'center' };

        const infoRow = sheet.addRow([
            `ID Proyecto: ${proyecto.idproyecto}   |   Nombre del Proyecto: ${proyecto.nombrepr}`
        ]);
        sheet.mergeCells(infoRow.number, 1, infoRow.number, totalColumnas);
        infoRow.getCell(1).alignment = { horizontal: 'center' };

        sheet.addRow([]);

        sheet.columns = [
            { width: 40 },
            { width: 30 },
            ...yearsOrdenados.map(() => ({ width: 18 })),
            { width: 35 },
            { width: 20 },
        ];

        const headerRow = sheet.addRow([
            'Actividad',
            'Rubro',
            ...yearsOrdenados.map(y => y.toString()),
            'Observación',
            'Total por actividad',
        ]);

        headerRow.eachCell(cell => {
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF7A0000' },
            };
            cell.alignment = { horizontal: 'center' };
            cell.border = border;
        });

        const filas = [];

        Object.entries(erogacionesPorActividad).forEach(([idActividad, erogaciones2]) => {
            const actividad = proyecto.actividades.find(
                a => Number(a.idactividad) === Number(idActividad)
            );

            const rubrosAgrupados = {};

            erogaciones2.forEach(er => {
                if (!rubrosAgrupados[er.rubropl]) {
                    rubrosAgrupados[er.rubropl] = {
                        actividad: actividad?.nombreact || '',
                        rubro: rubros.find(r => r.id === parseInt(er.rubropl))?.name || '',
                        valores: {},
                        observacion: er.observacionpl || '',
                    };
                }

                rubrosAgrupados[er.rubropl].valores[er.agno] =
                    (rubrosAgrupados[er.rubropl].valores[er.agno] || 0) + er.valor;
            });

            Object.values(rubrosAgrupados).forEach(r => filas.push(r));
        });

        const totalesPorAnio = {};
        yearsOrdenados.forEach(y => (totalesPorAnio[y] = 0));

        filas.forEach(f => {
            const row = sheet.addRow([
                f.actividad,
                f.rubro,
                ...yearsOrdenados.map(y => {
                    totalesPorAnio[y] += f.valores[y] || 0;
                    return f.valores[y] || 0;
                }),
                f.observacion,
                yearsOrdenados.reduce((s, y) => s + (f.valores[y] || 0), 0),
            ]);

            row.eachCell(cell => {
                cell.border = border;
                if (typeof cell.value === 'number') {
                    cell.numFmt = '#,##0';
                    cell.alignment = { horizontal: 'right' };
                }
            });
        });

        const totalRow = sheet.addRow([
            'Valores totales por año',
            '',
            ...yearsOrdenados.map(y => totalesPorAnio[y]),
            '',
            '',
        ]);

        totalRow.eachCell((cell, col) => {
            cell.border = border;
            cell.font = { bold: true };
            if (col > 2 && col <= 2 + yearsOrdenados.length) {
                cell.numFmt = '#,##0';
                cell.alignment = { horizontal: 'right' };
            }
        });

        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
            new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            }),
            'Detalle_presupuesto_por_rubro.xlsx'
        );
    };

    const getYears = () => {
        const years = new Set();

        Object.values(erogacionesPorActividad).forEach(lista =>
            lista.forEach(e => years.add(e.agno))
        );

        Object.values(dedicacionPorActividad).forEach(lista =>
            lista.forEach(d => years.add(d.agno))
        );

        return [...years].sort();
    };

    const getErogacion = (idActividad, anio) => {
        const lista = erogacionesPorActividad[idActividad] || [];
        return lista.find(e => e.agno === anio)?.valor || 0;
    };

    const getDedicacion = (idActividad, anio) => {
        const lista = dedicacionPorActividad[idActividad] || [];
        return lista.find(d => d.agno === anio)?.valor || 0;
    };

    const getNombreActividad = (idActividad) =>
        proyecto?.actividades?.find(
            act => Number(act.idactividad) === Number(idActividad)
        )?.nombreact || `Actividad ${idActividad}`;

    const getTotalErogacionAnio = (anio) =>
        Object.keys(erogacionesPorActividad).reduce(
            (sum, idActividad) => sum + getErogacion(idActividad, anio),
            0
        );

    const getTotalDedicacionAnio = (anio) =>
        Object.keys(erogacionesPorActividad).reduce(
            (sum, idActividad) => sum + getDedicacion(idActividad, anio),
            0
        );


    const exportarExcelPresupuestoPlaneado = async () => {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Presupuesto Planeado');

        const years = getYears();
        const totalColumnas = 1 + years.length * 2 + 3;

        const border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
        };

        worksheet.addRow([]);

        const tituloRow = worksheet.addRow(['Presupuesto Planeado del Proyecto']);
        worksheet.mergeCells(tituloRow.number, 1, tituloRow.number, totalColumnas);
        tituloRow.getCell(1).font = { bold: true, size: 14 };
        tituloRow.getCell(1).alignment = { horizontal: 'center' };

        const infoRow = worksheet.addRow([
            `ID Proyecto: ${proyecto?.idproyecto} | Nombre del Proyecto: ${proyecto?.nombrepr}`
        ]);
        worksheet.mergeCells(infoRow.number, 1, infoRow.number, totalColumnas);
        infoRow.getCell(1).alignment = { horizontal: 'center' };

        worksheet.addRow([]);

        worksheet.columns = [
            { width: 40 },
            ...years.flatMap(() => [
                { width: 20 },
                { width: 22 }
            ]),
            { width: 22 },
            { width: 22 },
            { width: 22 }
        ];

        const headerRow1 = ['Actividad / Año'];
        years.forEach(y => headerRow1.push(y, y));
        headerRow1.push('Subtotal', 'Subtotal', 'Total Actividad');

        const rowHeader1 = worksheet.addRow(headerRow1);

        const headerRow2 = [''];
        years.forEach(() =>
            headerRow2.push('Presupuesto Erogación', 'Dedicación Personal')
        );
        headerRow2.push(
            'Presupuesto Erogación',
            'Dedicación Personal',
            'Total Actividad'
        );

        const rowHeader2 = worksheet.addRow(headerRow2);

        worksheet.mergeCells(rowHeader1.number, 1, rowHeader2.number, 1);

        let colIndex = 2;
        years.forEach(() => {
            worksheet.mergeCells(rowHeader1.number, colIndex, rowHeader1.number, colIndex + 1);
            colIndex += 2;
        });

        worksheet.mergeCells(rowHeader1.number, colIndex, rowHeader1.number, colIndex + 1);
        worksheet.mergeCells(rowHeader1.number, colIndex + 2, rowHeader1.number, colIndex + 2);

        [rowHeader1, rowHeader2].forEach(row => {
            row.eachCell(cell => {
                cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: 'FF7A0000' }
                };
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
                cell.border = border;
            });
        });

        Object.keys(erogacionesPorActividad).forEach(idActividad => {
            const row = [];
            let subtotalErogacion = 0;
            let subtotalDedicacion = 0;

            row.push(getNombreActividad(idActividad));

            years.forEach(year => {
                const erogacion = getErogacion(idActividad, year);
                const dedicacion = getDedicacion(idActividad, year);

                subtotalErogacion += erogacion;
                subtotalDedicacion += dedicacion;

                row.push(erogacion, dedicacion);
            });

            row.push(subtotalErogacion, subtotalDedicacion);
            row.push(subtotalErogacion + subtotalDedicacion);

            const dataRow = worksheet.addRow(row);

            dataRow.eachCell(cell => {
                cell.border = border;
                if (typeof cell.value === 'number') {
                    cell.numFmt = '"$"#,##0';
                    cell.alignment = { horizontal: 'right' };
                }
            });
        });

        const totalRow = ['Valores totales del proyecto'];

        let totalErogacionProyecto = 0;
        let totalDedicacionProyecto = 0;

        years.forEach(year => {
            const te = getTotalErogacionAnio(year);
            const td = getTotalDedicacionAnio(year);

            totalErogacionProyecto += te;
            totalDedicacionProyecto += td;

            totalRow.push(te, td);
        });

        totalRow.push(totalErogacionProyecto, totalDedicacionProyecto);
        totalRow.push(totalErogacionProyecto + totalDedicacionProyecto);

        const totalRowExcel = worksheet.addRow(totalRow);

        totalRowExcel.eachCell(cell => {
            cell.font = { bold: true };
            cell.border = border;
            if (typeof cell.value === 'number') {
                cell.numFmt = '"$"#,##0';
                cell.alignment = { horizontal: 'right' };
            }
        });

        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
            new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            }),
            `Presupuesto_Planeado_Proyecto_${proyecto?.idproyecto}.xlsx`
        );
    };

    const exportarResumenProyectoExcel = async () => {
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('Resumen Proyecto');

        let row = 1;

        const addTitle = (text) => {
            ws.mergeCells(row, 1, row, 14);

            const titleCell = ws.getCell(row, 1);

            titleCell.value = text;
            titleCell.font = {
                bold: true,
                color: { argb: 'FFFFFFFF' }
            };

            titleCell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF7A0000' }
            };

            titleCell.alignment = {
                horizontal: 'center',
                vertical: 'middle'
            };

            row++;
        };

        const addKeyValue = (key, value) => {
            const keyCell = ws.getCell(row, 1);
            const valueCell = ws.getCell(row, 2);

            keyCell.value = key;
            valueCell.value = value ?? '-';

            keyCell.font = {
                bold: true,
                color: { argb: 'FFFFFFFF' }
            };

            keyCell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF7A0000' }
            };

            row++;
        };

        const addKeyValues = (key, values = []) => {
            if (!values.length) return;

            const startRow = row;

            values.forEach((value, index) => {
                const keyCell = ws.getCell(row, 1);

                ws.mergeCells(row, 2, row, 14);
                const valueCell = ws.getCell(row, 2);

                if (index === 0) {
                    keyCell.value = key;
                    keyCell.font = {
                        bold: true,
                        color: { argb: 'FFFFFFFF' }
                    };
                    keyCell.fill = {
                        type: 'pattern',
                        pattern: 'solid',
                        fgColor: { argb: 'FF7A0000' }
                    };
                    keyCell.alignment = {
                        vertical: 'top',
                        horizontal: 'left'
                    };
                }

                valueCell.value = value || '-';
                valueCell.alignment = {
                    wrapText: true,
                    vertical: 'top'
                };

                row++;
            });

            if (values.length > 1) {
                ws.mergeCells(startRow, 1, row - 1, 1);
            }
        };

        const addKeyValueLong = (key, value) => {
            const startRow = row;

            const keyCell = ws.getCell(row, 1);
            keyCell.value = key;
            keyCell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            keyCell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF7A0000' }
            };
            keyCell.alignment = { vertical: 'top' };

            ws.mergeCells(row, 2, row, 14);
            const valueCell = ws.getCell(row, 2);
            valueCell.value = value || '-';
            valueCell.alignment = { wrapText: true, vertical: 'top' };

            row += 1;
        };

        addTitle('RESUMEN DEL PROYECTO');
        addKeyValueLong('ID Proyecto', proyecto.idproyecto);
        addKeyValueLong('Nombre del Proyecto', proyecto.nombrepr);


        addTitle('DATOS GENERALES');
        addKeyValueLong('Plan', getNombrePorId(planes, proyecto.idplan));
        addKeyValueLong('Responsable', getNombrePorStr(responsables, proyecto.ccresponsablepr));
        addKeyValueLong('Unidad Ejecutora', getNombrePorId(unidadejecutora, proyecto.unidadejecutora));
        addKeyValueLong('SNIES', getNombreSnies(snies, proyecto.sniespr));
        addKeyValueLong('Estado', getNombrePorSec(estados, proyecto.estadopr));

        addKeyValues(
            'OBJETIVOS',
            proyecto.objetivos
                .filter(o => o.tipoob !== 3)
                .map(o => `• ${o.descripcionob}`)
        );

        addKeyValues(
            'METAS',
            proyecto.objetivos
                .filter(o => o.tipoob === 3)
                .map(o => `• ${o.descripcionob}`)
        );

        addKeyValues(
            'INDICADORES DEL PROYECTO',
            proyecto.indicadores.map(i =>
                `Indicador: ${i.nombreind} | Periodicidad: ${i.periodicidadind} | Descripción: ${i.descripcioncal}`
            )
        );

        addKeyValueLong('JUSTIFICACIÓN', proyecto.justificacionpr);

        ws.columns = [
            { width: 12 },
            { width: 12 },
            { width: 30 },
            { width: 20 },
            { width: 18 },
            { width: 8 },
            { width: 8 },
            { width: 8 },
            { width: 18 },
            { width: 8 },
            { width: 14 },
            { width: 20 },
        ];

        row++;

        ws.mergeCells(`A${row}:M${row}`);
        const titleCell = ws.getCell(`A${row}`);

        titleCell.value = 'Actividades';
        titleCell.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
        titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
        titleCell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: '8B0000' }
        };

        row++;

        ws.mergeCells(`F${row}:I${row}`);
        ws.mergeCells(`J${row}:M${row}`);

        ws.getCell(`A${row}`).value = 'Actividad';
        ws.getCell(`B${row}`).value = 'Fecha inicio';
        ws.getCell(`C${row}`).value = 'Fecha fin';
        ws.getCell(`D${row}`).value = 'Descripción';
        ws.getCell(`E${row}`).value = 'Responsable';

        ws.getCell(`G${row}`).value = 'Dedicación de personal';
        ws.getCell(`J${row}`).value = 'Erogación';

        const headerRow = ws.getRow(row);
        headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        headerRow.alignment = { horizontal: 'center', vertical: 'middle' };
        headerRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: '8B0000' }
        };

        row++;

        proyecto.actividades.forEach(act => {

            const ded = dedicaciones[act.idactividad] || [];
            const ero = erogaciones[act.idactividad] || [];
            const ind = indicadoresAct[act.idactividad] || [];

            const dedRows = ded.flatMap(d => d.horas?.map(h => ({ ...d, h })) || []);
            const maxRows = Math.max(dedRows.length, ero.length, ind.length, 1);

            const startRow = row;

            ws.getCell(`A${row}`).value = act.nombreact;
            ws.getCell(`B${row}`).value = act.fechainiact;
            ws.getCell(`C${row}`).value = act.fechafinact;
            ws.getCell(`D${row}`).value = act.descripcionact;
            ws.getCell(`E${row}`).value =
                getNombrePorStr(responsables, act.responsableact);

            ws.getCell(`F${row}`).value = 'Nombre /Cargo';
            ws.getCell(`G${row}`).value = 'Año';
            ws.getCell(`H${row}`).value = 'Horas';
            ws.getCell(`I${row}`).value = 'Cant';

            ws.getCell(`J${row}`).value = 'Rubro';
            ws.getCell(`K${row}`).value = 'Año';
            ws.getCell(`L${row}`).value = 'Valor';
            ws.getCell(`M${row}`).value = 'Observación';

            ws.getRow(row).font = { bold: true };
            ws.getRow(row).fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'EFEFEF' }
            };

            row++;

            for (let i = 0; i < maxRows; i++) {

                const d = dedRows[i];
                const e = ero[i];
                const x = ind[i];

                ws.addRow([
                    '', '', '', '', '',

                    d
                        ? (d.nombreparticpprs !== 'Sin definir'
                            ? getNombrePorStr(responsables, d.nombreparticpprs.trim())
                            : d.cargoparticprs)
                        : '',
                    d?.h?.id?.agno || '',
                    d?.h?.horas || '',
                    d?.h?.cantPer || '',

                    e ? rubros.find(r => r.id === parseInt(e.rubropl))?.name : '',
                    e?.agno || '',
                    e ? Number(e.valor).toLocaleString('es-CO', { style: 'currency', currency: 'COP' }) : '',
                    e?.observacionpl || ''
                ]);

                row++;
            }

            ws.mergeCells(`A${startRow}:A${row - 1}`);
            ws.mergeCells(`B${startRow}:B${row - 1}`);
            ws.mergeCells(`C${startRow}:C${row - 1}`);
            ws.mergeCells(`D${startRow}:D${row - 1}`);
        });

        ws.eachRow(row1 => {
            row1.eachCell(cell => {
                cell.alignment = {
                    wrapText: true,
                    vertical: 'top'
                };
                cell.border = {
                    top: { style: 'thin' },
                    left: { style: 'thin' },
                    bottom: { style: 'thin' },
                    right: { style: 'thin' }
                };
            });
        });

        const buffer = await wb.xlsx.writeBuffer();
        saveAs(
            new Blob([buffer]),
            `Resumen_Proyecto_${proyecto.idproyecto}.xlsx`
        );
    };

    const exportarResumenProyectoWord = async () => {

        const borderNone = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
        const rojoInstitucional = "7A0000";

        const createHeaderCell = (text) => new WTableCell({
            children: [new Paragraph({
                children: [new TextRun({ text, bold: true, color: "FFFFFF" })],
                alignment: AlignmentType.CENTER
            })],
            shading: { fill: rojoInstitucional },
            verticalAlign: VerticalAlign.CENTER,
        });

        const actividadesRows = [

            new WTableRow({
                children: [
                    new WTableCell({
                        children: [new Paragraph({
                            children: [new TextRun({ text: "ACTIVIDADES DEL PROYECTO", bold: true, size: 28, color: "FFFFFF" })],
                            alignment: AlignmentType.CENTER
                        })],
                        columnSpan: 7,
                        shading: { fill: "8B0000" },
                    })
                ]
            }),

            new WTableRow({
                children: [
                    createHeaderCell("Actividad"),
                    createHeaderCell("Inicio/Fin"),
                    createHeaderCell("Descripción"),
                    createHeaderCell("Responsable"),
                    createHeaderCell("Dedicación Pers."),
                    createHeaderCell("Erogación"),
                ]
            })
        ];

        proyecto.actividades.forEach(act => {
            const ded = dedicaciones[act.idactividad] || [];
            const ero = erogaciones[act.idactividad] || [];

            const dedText = ded.flatMap(d => d.horas?.map(h =>
                `• ${d.nombreparticpprs !== 'Sin definir' ? getNombrePorStr(responsables, d.nombreparticpprs) : d.cargoparticprs} (${h.id.agno}): ${h.horas}h`
            ) || []).join('\n');

            const eroText = ero.map(e => {
                const rubroNom = rubros.find(r => r.id === parseInt(e.rubropl))?.name || 'N/A';
                const valor = Number(e.valor).toLocaleString('es-CO', { style: 'currency', currency: 'COP' });
                return `• ${rubroNom} (${e.agno}): ${valor}`;
            }).join('\n');

            actividadesRows.push(new WTableRow({
                children: [
                    new WTableCell({ children: [new Paragraph(act.nombreact)] }),
                    new WTableCell({ children: [new Paragraph(`${act.fechainiact}\nal\n${act.fechafinact}`)] }),
                    new WTableCell({ children: [new Paragraph(act.descripcionact)] }),
                    new WTableCell({ children: [new Paragraph(getNombrePorStr(responsables, act.responsableact))] }),
                    new WTableCell({ children: [new Paragraph({ text: dedText || '-', spacing: { before: 100 } })] }),
                    new WTableCell({ children: [new Paragraph({ text: eroText || '-', spacing: { before: 100 } })] }),
                ]
            }));
        });

        const doc = new Document({
            sections: [{
                properties: {},
                children: [

                    new Paragraph({
                        text: "RESUMEN DEL PROYECTO",
                        heading: HeadingLevel.HEADING_1,
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 200 }
                    }),

                    new Paragraph({ children: [new TextRun({ text: "ID Proyecto: ", bold: true }), new TextRun(proyecto.idproyecto.toString())] }),
                    new Paragraph({ children: [new TextRun({ text: "Nombre: ", bold: true }), new TextRun(proyecto.nombrepr)] }),
                    new Paragraph({ children: [new TextRun({ text: "Estado: ", bold: true }), new TextRun(getNombrePorSec(estados, proyecto.estadopr))] }),

                    new Paragraph({ text: "", spacing: { after: 200 } }),

                    new Paragraph({
                        text: "JUSTIFICACIÓN",
                        heading: HeadingLevel.HEADING_2,
                    }),
                    new Paragraph({
                        text: proyecto.justificacionpr,
                        alignment: AlignmentType.JUSTIFIED,
                        spacing: { after: 300 }
                    }),

                    new WTable({
                        columnWidths: [2000, 1500, 2500, 1500, 2500, 2500],
                        rows: actividadesRows,
                        width: { size: 100, type: WidthType.PERCENTAGE }
                    }),
                ],
            }],
        });

        const buffer = await Packer.toBlob(doc);
        saveAs(buffer, `Resumen_Proyecto_${proyecto.idproyecto}.docx`);
    };

    return (
        <DashboardContent>
            <CustomBreadcrumbs
                heading="Detalle proyecto"
                links={[
                    { name: 'Dashboard', href: paths.dashboard.root },
                    { name: 'Proyectos activos', href: paths.dashboard.gestion.gestionProyectosActivos },
                    { name: "Detalle proyecto" },
                ]}

                sx={{ mb: { xs: 3, md: 5 } }}
            />
            <Box display="flex" justifyContent="flex-end" gap={2} mb={2}>
                <Button
                    variant="outlined"
                    color="secondary"
                    startIcon={<ArrowLeft size="20" />}
                    onClick={handleVolver}
                >
                    Volver
                </Button>
                <Button
                    variant="contained"
                    color="primary"
                    onClick={() => setModalResumen(true)}
                >
                    Ver resumen del proyecto
                </Button>
                <Button
                    variant="contained"
                    color="primary"
                    onClick={() => setModalResumenOpen(true)}
                >
                    Ver detalle por rubro
                </Button>
                <Button
                    variant="contained"
                    sx={{ bgcolor: rojoHeader, '&:hover': { bgcolor: rojoTotal } }}
                    onClick={() => setModalPresupuestoPlaneadoOpen(true)}
                >
                    Ver detalle presupuesto planeado
                </Button>

            </Box>
            <Paper sx={{ pb: 4 }} id="detalle-proyecto-pdf">
                { }
                <Accordion defaultExpanded>
                    <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />}>
                        <Typography variant="h6">Datos Básicos</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                        <Grid container spacing={2}>
                            <Grid item xs={12} md={12}><strong>ID:</strong> {proyecto.idproyecto}</Grid>
                            <Grid item xs={12} md={6}><strong>Nombre:</strong> {proyecto.nombrepr}</Grid>
                            <Grid item xs={12} md={6}><strong>Estado:</strong> {getNombrePorSec(estados, proyecto.estadopr)}</Grid>
                            <Grid item xs={12} md={6}><strong>Plan:</strong> {getNombrePorId(planes, proyecto.idplan)}</Grid>
                            <Grid item xs={12} md={6}><strong>SNIES:</strong> {getNombreSnies(snies, proyecto.sniespr)}</Grid>
                            <Grid item xs={12} md={6}><strong>Unidad Ejecutora:</strong> {getNombrePorId(unidadejecutora, proyecto.unidadejecutora)}</Grid>
                            <Grid item xs={12} md={6}><strong>Director:</strong> {getNombrePorStr(responsables, proyecto.ccdirectorpr)}</Grid>
                            <Grid item xs={12} md={6}><strong>Responsable:</strong> {getNombrePorStr(responsables, proyecto.ccresponsablepr)}</Grid>
                            <Grid item xs={12} md={6}><strong>Fecha Inicio:</strong> {proyecto.fechainipr}</Grid>
                            <Grid item xs={12} md={6}><strong>Fecha Fin:</strong> {proyecto.fechafinpr}</Grid>
                            <Grid item xs={12} md={6}><strong>Fecha de Creación:</strong> {proyecto.fechacrea}</Grid>
                        </Grid>
                    </AccordionDetails>
                </Accordion>

                { }
                <Accordion>
                    <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />} sx={{ bgcolor: '#f5f5f5' }}>
                        <Typography variant="h6">Justificación</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                        <Typography>{proyecto.justificacionpr || '-'}</Typography>
                    </AccordionDetails>
                </Accordion>

                <Accordion>
                    <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />} sx={{ bgcolor: '#f5f5f5' }}>
                        <Typography variant="h6">Objetivos</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                        <Typography><strong>General:</strong> {proyecto.objetivos.find(item => item.tipoob === 1)?.descripcionob}</Typography>
                        <Typography><strong>Específicos:</strong></Typography>
                        <ul>
                            {proyecto.objetivos.filter(item => item.tipoob === 2).map((o, i) => <li key={i}>{o.descripcionob}</li>)}
                        </ul>
                    </AccordionDetails>
                </Accordion>

                { }
                <Accordion>
                    <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />} sx={{ bgcolor: '#f5f5f5' }}>
                        <Typography variant="h6">Metas</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                        <ul>
                            {proyecto.objetivos.filter(item => item.tipoob === 3).map((o, i) => <li key={i}>{o.descripcionob}</li>)}
                        </ul>
                    </AccordionDetails>
                </Accordion>

                { }
                {proyecto.indicadores?.length > 0 && (
                    <Accordion>
                        <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />} sx={{ bgcolor: '#f5f5f5' }}>
                            <Typography variant="h6">Indicadores</Typography>
                        </AccordionSummary>
                        <AccordionDetails>
                            <Table stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Nombre</TableCell>
                                        <TableCell>Periodicidad</TableCell>
                                        <TableCell>Descripción</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {proyecto.indicadores.map((ind, i) => (
                                        <TableRow key={i}>
                                            <TableCell >{ind.nombreind}</TableCell>
                                            <TableCell >{ind.periodicidadind}</TableCell>
                                            <TableCell >{ind.descripcioncal}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </AccordionDetails>
                    </Accordion>
                )}

                { }
                <Accordion>
                    <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />} sx={{ bgcolor: '#f5f5f5' }}>
                        <Typography variant="h6">Actividades</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                        {proyecto.actividades?.map((act) => (
                            <Accordion key={act.idactividad} sx={{ mb: 2 }}>
                                <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />} sx={{ bgcolor: '#c46060ff' }}>
                                    <Typography variant="subtitle1">{act.nombreact}</Typography>
                                </AccordionSummary>
                                <AccordionDetails>
                                    <Typography><strong>Fechas:</strong> {act.fechainiact.split("T")[0]} a {act.fechafinact.split("T")[0]}</Typography>
                                    <Typography><strong>Descripción:</strong> {act.descripcionact || '-'}</Typography>

                                    <Button
                                        variant="outlined"
                                        size="small"
                                        onClick={() => toggleDetalleActividad(act.idactividad)}
                                        sx={{ mt: 1, mb: 2 }}
                                    >
                                        {openDetallesActividad[act.idactividad] ? 'Ocultar detalles' : 'Ver detalles'}
                                    </Button>

                                    <Collapse in={openDetallesActividad[act.idactividad]}>
                                        <DetalleActividad actividad={act} />
                                    </Collapse>
                                </AccordionDetails>
                            </Accordion>
                        ))}
                    </AccordionDetails>
                </Accordion>

                { }
                {proyecto.archivos?.length > 0 && (
                    <Accordion defaultExpanded>
                        <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />} sx={{ bgcolor: '#f5f5f5' }}>
                            <Typography variant="h6">Documentos Adjuntos</Typography>
                        </AccordionSummary>
                        <AccordionDetails>
                            {loadingArchivos ? (
                                <Typography>Cargando archivos...</Typography>
                            ) : archivos.length === 0 ? (
                                <Typography>No hay documentos adjuntos para este proyecto.</Typography>
                            ) : (
                                <Table stickyHeader>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>#</TableCell>
                                            <TableCell>Nombre Archivo</TableCell>
                                            <TableCell>Observación</TableCell>
                                            <TableCell align="right">Acciones</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {archivos.map((doc, i) => (
                                            <TableRow key={doc.idarchivo}>
                                                <TableCell>{i + 1}</TableCell>
                                                <TableCell>{doc.nombreorig}</TableCell>
                                                <TableCell>{doc.observacion}</TableCell>
                                                <TableCell align="right">
                                                    { }
                                                    <IconButton
                                                        color="primary"
                                                        size="small"
                                                        onClick={() =>
                                                            window.open(`${API_BASE_URL}/archivos/download/${doc.idarchivo}`, "_blank")
                                                        }
                                                    >
                                                        <DocumentDownload size={18} />
                                                    </IconButton>

                                                    { }
                                                    <IconButton
                                                        color="error"
                                                        size="small"
                                                        onClick={async () => {
                                                            if (!window.confirm("¿Desea eliminar este archivo?")) return;
                                                            try {
                                                                await fetch(`${API_BASE_URL}/archivos/${doc.idarchivo}`, {
                                                                    method: "DELETE",
                                                                });
                                                                setArchivos(prev => prev.filter(a => a.idarchivo !== doc.idarchivo));
                                                                toast.success("Archivo eliminado correctamente");
                                                            } catch (error) {
                                                                console.error("Error eliminando archivo:", error);
                                                                toast.error("No se pudo eliminar el archivo");
                                                            }
                                                        }}
                                                    >
                                                        <Trash size={18} />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </AccordionDetails>
                    </Accordion>
                )}

                { }
                {proyecto.ejes?.length > 0 && (
                    <Accordion>
                        <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />} sx={{ bgcolor: '#f5f5f5' }}>
                            <Typography variant="h6">Alineación institucional</Typography>
                        </AccordionSummary>
                        <AccordionDetails>
                            {proyecto.ejes.map((item, i) => (
                                <Box key={i} mt={2}>
                                    <Typography><strong>Eje:</strong> {ejes.find(item2 => item2.id === item.idejeprograma).name}</Typography>
                                    <Typography><strong>Objetivo:</strong></Typography>
                                    <Typography>{ejes.find(item2 => item2.id === item.idejeprograma).objective}</Typography>
                                </Box>
                            ))}
                            <Divider />

                            <Typography variant="h6">Factores de Evaluación</Typography>

                            <Table stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Fin</TableCell>
                                        <TableCell>Factor</TableCell>
                                        <TableCell>Característica</TableCell>
                                        <TableCell>Eje Relacionado</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {proyecto.factores.map((item, i) => (
                                        <TableRow key={i}>
                                            <TableCell >{item.idfin}</TableCell>
                                            <TableCell >{item.idfactor}</TableCell>
                                            <TableCell >{item.nombrecaract}</TableCell>
                                            <TableCell >{ejes.find(item2 => item2.id === Number(item.eje)).name}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </AccordionDetails>
                    </Accordion>
                )}

                { }


                { }
                {seguimientosList?.filter(seg => seg.idproyecto === proyecto.idproyecto).length > 0 && (
                    <Accordion>
                        <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />} sx={{ bgcolor: '#f5f5f5' }}>
                            <Typography variant="h6">Historial de Seguimientos</Typography>
                        </AccordionSummary>
                        <AccordionDetails>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr>
                                        <th style={tdStyle}>ID Seg.</th>
                                        <th style={tdStyle}>Fecha de Seguimiento</th>
                                        <th style={tdStyle}>Estado</th>
                                        <th style={tdStyle}>Avance (%)</th>
                                        <th style={tdStyle}>Detalle</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {seguimientosList
                                        .filter(seg => seg.idproyecto === proyecto.idproyecto)
                                        .map((seg, idx) => (
                                            <tr key={idx}>
                                                <td style={tdStyle}>{seg.idseguimiento}</td>
                                                <td style={tdStyle}>{seg.fechaseg}</td>
                                                <td style={tdStyle}>{getEstadoResumen(seg.estadoseg)}</td>

                                                <td style={tdStyle}>{seg.prcntavanceproyseg}%</td>
                                                <td style={tdStyle}>
                                                    <Button variant="outlined" size="small" onClick={() => handleOpenModal(seg)}>
                                                        Ver
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                </tbody>
                            </table>
                        </AccordionDetails>
                    </Accordion>
                )}

                <Accordion>
                    <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />} sx={{ bgcolor: '#f5f5f5' }}>
                        <Typography variant="h6">Resumen de Presupuesto del Proyecto</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                        <Table stickyHeader>
                            <TableHead>
                                <TableRow>
                                    <TableCell> Actividades / Año</TableCell>
                                    <TableCell align="right"> SubTotal Dedicación</TableCell>
                                    <TableCell align="right"> SubTotal Erogación</TableCell>
                                    <TableCell align="right"> Total Actividad</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {
                                    proyecto.actividades.map((act, idx) => {
                                        const totalDedicacion = dedicacionPorActividad[act.idactividad]?.reduce((sum, e) => sum + (e.valor || 0), 0) || 0;
                                        const totalErogacion = erogacionesPorActividad[act.idactividad]?.reduce((sum, e) => sum + (e.valor || 0), 0) || 0;
                                        const totalActividad = totalDedicacion + totalErogacion;

                                        sumaErogacion += totalErogacion;
                                        sumaPersonal += totalDedicacion;
                                        sumaTotal += totalActividad;

                                        return (
                                            <TableRow key={idx}>
                                                <TableCell >{act.nombreact}</TableCell>
                                                <TableCell align="right">${totalDedicacion.toLocaleString()}</TableCell>
                                                <TableCell align="right">${totalErogacion.toLocaleString()}</TableCell>
                                                <TableCell align="right">${totalActividad.toLocaleString()}</TableCell>
                                            </TableRow>
                                        );
                                    })}
                                <TableRow sx={{ fontWeight: "bold" }}>
                                    <TableCell sx={{ fontWeight: "bold" }}>Total</TableCell>
                                    <TableCell align="right" sx={{ fontWeight: "bold" }}>
                                        ${sumaPersonal.toLocaleString()}
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: "bold" }}>
                                        ${sumaErogacion.toLocaleString()}
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: "bold" }}>
                                        ${sumaTotal.toLocaleString()}
                                    </TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </AccordionDetails>
                </Accordion>

            </Paper>

            {seguimientoSeleccionado !== null ?
                <Modal open={modalOpen} onClose={handleCloseModal}>
                    <Box
                        sx={{
                            position: 'absolute',
                            top: '50%',
                            left: '50%',
                            transform: 'translate(-50%, -50%)',
                            width: '80%',
                            maxHeight: '90vh',
                            bgcolor: 'background.paper',
                            boxShadow: 24,
                            p: 4,
                            borderRadius: 2,
                            overflowY: 'auto',
                        }}
                    >
                        <Accordion defaultExpanded>
                            <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />}>
                                <Typography variant="h6">SEGUIMIENTO GENERAL DEL PROYECTO</Typography>
                            </AccordionSummary>
                            <AccordionDetails>
                                <SeguimientoGeneralTerminado idSeguimiento={seguimientoSeleccionado.idseguimiento} />
                            </AccordionDetails>
                        </Accordion>

                        <Accordion>
                            <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />}>
                                <Typography variant="h6">SEGUIMIENTO ACTIVIDADES</Typography>
                            </AccordionSummary>
                            <AccordionDetails>
                                <SeguimientoActividadesTerminado idSeguimiento={seguimientoSeleccionado.idseguimiento} idProyecto={proyecto.idproyecto} />
                            </AccordionDetails>
                        </Accordion>

                        <Accordion>
                            <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />}>
                                <Typography variant="h6">SEGUIMIENTO DE METAS E INDICADORES</Typography>
                            </AccordionSummary>
                            <AccordionDetails>
                                <SeguimientoMetasTerminado idSeguimiento={seguimientoSeleccionado.idseguimiento} idProyecto={proyecto.idproyecto} />
                            </AccordionDetails>
                        </Accordion>

                        { }
                        <Accordion>
                            <AccordionSummary expandIcon={<ArrowDown2 size="20" variant="Outline" />}>
                                <Typography variant="h6">EJECUCIÓN PRESUPUESTAL</Typography>
                            </AccordionSummary>
                            <AccordionDetails>

                                <EjecucionPresupuestal idSeguimiento={seguimientoSeleccionado.idseguimiento} />

                            </AccordionDetails>
                        </Accordion>

                        <Box mt={2} display="flex" justifyContent="flex-end">
                            <Button variant="contained" onClick={handleCloseModal}>Cerrar</Button>
                        </Box>
                    </Box>
                </Modal>
                :
                <></>
            }
            {!esGestionador && (
                <AccionesAdministrador proyecto={proyecto} />
            )}
            { }
            {!esGestionador && (
                <Box display="flex" justifyContent="center" mt={3}>
                    {getNombrePorSec(estados, proyecto.estadopr) === "En Ejecución" ? (
                        <Button
                            variant="contained"
                            color="error"
                            onClick={handleFinalizarProyecto}
                        >
                            Finalizar proyecto
                        </Button>
                    ) : (
                        <Button
                            variant="contained"
                            color="primary"
                            onClick={handleIniciarEjecucion}
                        >
                            Iniciar ejecución del proyecto
                        </Button>
                    )}
                </Box>
            )}

            {esGestionador && (
                <Box display="flex" justifyContent="center" mt={3}>
                    {getNombrePorSec(estados, proyecto.estadopr) === "En Planeación" ? (
                        <Button
                            variant="contained"
                            color="error"
                            onClick={handleEnviarODI}
                        >
                            Enviar a la ODI
                        </Button>
                    ) : (
                        <></>
                    )}
                </Box>
            )}

            <Modal
                open={modalResumenOpen}
                onClose={() => setModalResumenOpen(false)}
            >
                <Box
                    sx={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: '96%',
                        maxWidth: 1450,
                        bgcolor: 'background.paper',
                        boxShadow: 24,
                        borderRadius: 2,
                        p: 3,
                        maxHeight: '92vh',
                        overflowY: 'auto',
                    }}
                >
                    { }
                    <Typography align="center" fontWeight="bold">
                        Detalle del presupuesto por Rubro.
                    </Typography>

                    <Typography variant="body2" align="center" sx={{ mb: 2 }}>
                        <strong>ID Proyecto:</strong> {proyecto.idproyecto} <br />
                        <strong>Nombre del Proyecto:</strong> {proyecto.nombrepr}
                    </Typography>
                    <Box display="flex" justifyContent="flex-end" my={3}>

                        <Button
                            variant="contained"
                            startIcon={<DocumentDownload />}
                            onClick={exportarExcelPresupuestoRubro}
                        >
                            Exportar a Excel
                        </Button>
                    </Box>
                    { }
                    <TableContainer
                        component={Paper}
                        variant="outlined"
                        sx={{
                            border: '1px solid #000',
                        }}
                    >
                        <Table
                            size="small"
                            sx={{
                                borderCollapse: 'collapse',
                                '& th, & td': {
                                    border: '1px solid #000',
                                },
                            }}
                        >
                            <TableHead>
                                <TableRow sx={{ bgcolor: rojoTotal }}>
                                    <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}>Actividad</TableCell>
                                    <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}>Rubro</TableCell>

                                    {(() => {
                                        const years = new Set();
                                        Object.values(erogacionesPorActividad).forEach(e =>
                                            e.forEach(r => years.add(r.agno))
                                        );
                                        return [...years].sort().map(y => (
                                            <TableCell
                                                key={y}
                                                align="right"
                                                sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}
                                            >
                                                {y}
                                            </TableCell>
                                        ));
                                    })()}

                                    <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}>
                                        Observación
                                    </TableCell>
                                    <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }} align="right">
                                        Total por actividad
                                    </TableCell>
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {(() => {
                                    const filas = [];
                                    const years = new Set();

                                    Object.values(erogacionesPorActividad).forEach(e =>
                                        e.forEach(r => years.add(r.agno))
                                    );
                                    const yearsOrdenados = [...years].sort();

                                    Object.entries(erogacionesPorActividad).forEach(
                                        ([idActividad, erogaciones1]) => {
                                            const actividad = proyecto.actividades.find(
                                                a => Number(a.idactividad) === Number(idActividad)
                                            );

                                            const rubros1 = {};

                                            erogaciones1.forEach(er => {
                                                if (!rubros1[er.rubropl]) {
                                                    rubros1[er.rubropl] = {
                                                        actividad: actividad?.nombreact || '-',
                                                        rubro: er.rubropl,
                                                        valores: {},
                                                        observacion: er.observacionpl || '',
                                                    };
                                                }
                                                rubros1[er.rubropl].valores[er.agno] =
                                                    (rubros1[er.rubropl].valores[er.agno] || 0) + er.valor;
                                            });

                                            Object.values(rubros1).forEach(r =>
                                                filas.push({ ...r, yearsOrdenados })
                                            );
                                        }
                                    );

                                    const totalesPorAnio = {};
                                    yearsOrdenados.forEach(y => (totalesPorAnio[y] = 0));

                                    filas.forEach(f =>
                                        yearsOrdenados.forEach(
                                            y => (totalesPorAnio[y] += f.valores[y] || 0)
                                        )
                                    );

                                    return (
                                        <>
                                            {filas.map((fila, i) => {
                                                const totalFila = fila.yearsOrdenados.reduce(
                                                    (s, y) => s + (fila.valores[y] || 0),
                                                    0
                                                );

                                                return (
                                                    <TableRow
                                                        key={i}
                                                        sx={{ bgcolor: i % 2 === 0 ? grisFila : '#fff' }}
                                                    >
                                                        <TableCell sx={{ bgcolor: rojoTotal, color: "#FFF" }}>{fila.actividad}</TableCell>
                                                        <TableCell sx={{ bgcolor: rojoTotal, color: "#FFF" }}>{rubros.find(r => r.id === parseInt(fila.rubro))?.name || ''}</TableCell>

                                                        {fila.yearsOrdenados.map(y => (
                                                            <TableCell key={y} align="right">
                                                                {(fila.valores[y] || 0).toLocaleString()}
                                                            </TableCell>
                                                        ))}

                                                        <TableCell>{fila.observacion}</TableCell>
                                                        <TableCell align="right" fontWeight="bold">
                                                            {totalFila.toLocaleString()}
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}

                                            { }
                                            <TableRow >
                                                <TableCell
                                                    colSpan={2}
                                                    sx={{
                                                        color: '#fff',
                                                        fontWeight: 'bold',
                                                        bgcolor: rojoTotal,
                                                    }}
                                                >
                                                    Valores totales por año
                                                </TableCell>

                                                {yearsOrdenados.map(y => (
                                                    <TableCell
                                                        key={y}
                                                        align="right"
                                                        sx={{ color: '#000', fontWeight: 'bold' }}
                                                    >
                                                        {totalesPorAnio[y].toLocaleString()}
                                                    </TableCell>
                                                ))}

                                                <TableCell />
                                                <TableCell />
                                            </TableRow>
                                        </>
                                    );
                                })()}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    { }
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 3 }}>
                        <Button
                            variant="outlined"
                            color="secondary"
                            onClick={() => setModalResumenOpen(false)}
                        >
                            Cerrar
                        </Button>
                    </Box>
                </Box>
            </Modal>

            <Modal
                open={modalPresupuestoPlaneadoOpen}
                onClose={() => setModalPresupuestoPlaneadoOpen(false)}
            >
                <Box
                    sx={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: '96%',
                        maxWidth: 1450,
                        bgcolor: 'background.paper',
                        boxShadow: 24,
                        borderRadius: 2,
                        p: 3,
                        maxHeight: '92vh',
                        overflowY: 'auto'
                    }}
                >
                    { }
                    <Typography variant="h6" align="center" sx={{ fontWeight: 'bold', mb: 1 }}>
                        Detalle del presupuesto planeado
                    </Typography>

                    <Typography align="center" sx={{ fontSize: 13 }}>
                        ID Proyecto: {proyecto?.idproyecto}
                    </Typography>
                    <Typography align="center" sx={{ fontSize: 13, mb: 2 }}>
                        Nombre del Proyecto: {proyecto?.nombrepr}
                    </Typography>

                    <Box display="flex" justifyContent="flex-end" mb={1}>
                        <Button
                            variant="contained"
                            startIcon={<DocumentDownload />}
                            onClick={exportarExcelPresupuestoPlaneado}
                        >
                            Descargar Detalle Presupuesto
                        </Button>
                    </Box>

                    { }
                    <TableContainer component={Paper}>
                        <Table size="small">
                            <TableHead>
                                { }
                                <TableRow sx={{ bgcolor: rojoHeader }}>
                                    <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoHeader }}>
                                        Actividad / Año
                                    </TableCell>

                                    {getYears().map(year => (
                                        <TableCell
                                            key={year}
                                            align="center"
                                            colSpan={2}
                                            sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoHeader }}
                                        >
                                            {year}
                                        </TableCell>
                                    ))}

                                    <TableCell align="center" colSpan={2} sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoHeader }}>
                                        Subtotal
                                    </TableCell>
                                    <TableCell align="center" sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoHeader }}>
                                        Total Actividad
                                    </TableCell>
                                </TableRow>

                                { }
                                <TableRow sx={{ bgcolor: rojoTotal }}>
                                    <TableCell sx={{ color: '#FFF', fontSize: 12, bgcolor: rojoHeader }} />

                                    {getYears().flatMap(year => (
                                        <React.Fragment key={year}>
                                            <TableCell sx={{ color: '#000', fontSize: 12 }}>
                                                Presupuesto Erogación
                                            </TableCell>
                                            <TableCell sx={{ color: '#000', fontSize: 12 }}>
                                                Dedicación Personal
                                            </TableCell>
                                        </React.Fragment>
                                    ))}

                                    { }
                                    <TableCell sx={{ color: '#000', fontSize: 12 }}>
                                        Presupuesto Erogación
                                    </TableCell>
                                    <TableCell sx={{ color: '#000', fontSize: 12 }}>
                                        Dedicación Personal
                                    </TableCell>

                                    { }
                                    <TableCell sx={{ color: '#000', fontSize: 12 }}>
                                        Total Actividad
                                    </TableCell>

                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {Object.keys(erogacionesPorActividad).map((idActividad, idx) => {
                                    let subtotalPersonal = 0;
                                    let subtotalErogacion = 0;

                                    return (
                                        <TableRow
                                            key={idActividad}
                                            sx={{ bgcolor: idx % 2 === 0 ? grisFila : '#fff' }}
                                        >
                                            { }
                                            <TableCell sx={{ color: '#FFF', fontSize: 12, bgcolor: rojoHeader }}>
                                                {getNombreActividad(idActividad)}
                                            </TableCell>

                                            { }
                                            {getYears().flatMap(year => {
                                                const dedicacion = getDedicacion(idActividad, year);
                                                const erogacion = getErogacion(idActividad, year);

                                                subtotalPersonal += dedicacion;
                                                subtotalErogacion += erogacion;

                                                return [
                                                    <TableCell
                                                        key={`${idActividad}-${year}-p`}
                                                        align="right"
                                                    >
                                                        ${dedicacion.toLocaleString('es-CO')}
                                                    </TableCell>,
                                                    <TableCell
                                                        key={`${idActividad}-${year}-e`}
                                                        align="right"
                                                    >
                                                        ${erogacion.toLocaleString('es-CO')}
                                                    </TableCell>
                                                ];
                                            })}

                                            { }
                                            <TableCell align="right">
                                                ${subtotalPersonal.toLocaleString('es-CO')}
                                            </TableCell>
                                            <TableCell align="right">
                                                ${subtotalErogacion.toLocaleString('es-CO')}
                                            </TableCell>

                                            { }
                                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                                                ${(subtotalPersonal + subtotalErogacion).toLocaleString('es-CO')}
                                            </TableCell>

                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                            { }
                            <TableRow>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: rojoTotal, color: "#FFF" }}>
                                    Valores totales del proyecto
                                </TableCell>

                                {getYears().flatMap(year => {
                                    const totalErogacion = getTotalErogacionAnio(year);
                                    const totalDedicacion = getTotalDedicacionAnio(year);

                                    return [
                                        <TableCell key={`tot-${year}-e`} align="right" sx={{ fontWeight: 'bold' }}>
                                            ${totalErogacion.toLocaleString('es-CO')}
                                        </TableCell>,
                                        <TableCell key={`tot-${year}-p`} align="right" sx={{ fontWeight: 'bold' }}>
                                            ${totalDedicacion.toLocaleString('es-CO')}
                                        </TableCell>
                                    ];
                                })}

                                { }
                                <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                                    ${getYears()
                                        .reduce((s, y) => s + getTotalErogacionAnio(y), 0)
                                        .toLocaleString('es-CO')}
                                </TableCell>
                                <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                                    ${getYears()
                                        .reduce((s, y) => s + getTotalDedicacionAnio(y), 0)
                                        .toLocaleString('es-CO')}
                                </TableCell>

                                { }
                                <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                                    ${(
                                        getYears().reduce((s, y) => s + getTotalErogacionAnio(y), 0) +
                                        getYears().reduce((s, y) => s + getTotalDedicacionAnio(y), 0)
                                    ).toLocaleString('es-CO')}
                                </TableCell>
                            </TableRow>

                        </Table>
                    </TableContainer>

                    { }
                    <Box textAlign="right" mt={2}>
                        <Button
                            variant="outlined"
                            onClick={() => setModalPresupuestoPlaneadoOpen(false)}
                        >
                            Cerrar
                        </Button>
                    </Box>
                </Box>
            </Modal>

            <Modal
                open={modalResumen}
                onClose={() => setModalResumen(false)}
            >
                <Box
                    sx={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: '96%',
                        maxWidth: 1450,
                        maxHeight: '90vh',
                        overflowY: 'auto',
                        bgcolor: 'background.paper',
                        boxShadow: 24,
                        borderRadius: 2
                    }}
                >
                    { }
                    <Box sx={{ p: 2 }}>
                        <Typography
                            variant="h6"
                            sx={{ color: '#000', fontWeight: 'bold', textAlign: 'center' }}
                        >
                            Resumen del Proyecto
                        </Typography>

                        <Typography sx={{ color: '#000', textAlign: 'center' }}>
                            ID Proyecto: {proyecto?.idproyecto}
                        </Typography>

                        <Typography sx={{ color: '#000', textAlign: 'center' }}>
                            Nombre del Proyecto: {proyecto?.nombrepr}
                        </Typography>
                    </Box>

                    { }
                    <TableContainer component={Paper} sx={{ m: 2 }}>
                        <Table size="small">
                            <TableBody>
                                {[
                                    ['Identificador del Proyecto', proyecto?.idproyecto],
                                    ['Nombre del Proyecto', proyecto?.nombrepr],
                                    ['Plan', getNombrePorId(planes, proyecto?.idplan)],
                                    ['Responsable', getNombrePorStr(responsables, proyecto?.ccresponsablepr)],
                                    ['Unidad Ejecutora', getNombrePorId(unidadejecutora, proyecto?.unidadejecutora)],
                                    ['SNIES', getNombreSnies(snies, proyecto?.sniespr)],
                                    ['Estado del Proyecto', getNombrePorSec(estados, proyecto?.estadopr)],
                                ].map(([label, value], index) => (
                                    <TableRow key={index}>
                                        <TableCell
                                            sx={{
                                                bgcolor: rojoTotal,
                                                color: '#fff',
                                                fontWeight: 'bold',
                                                width: '30%',
                                            }}
                                        >
                                            {label}
                                        </TableCell>
                                        <TableCell>{value || '-'}</TableCell>
                                    </TableRow>
                                ))}





                                <TableRow>
                                    <TableCell
                                        sx={{
                                            bgcolor: rojoTotal,
                                            color: '#fff',
                                            fontWeight: 'bold',
                                            verticalAlign: 'top'
                                        }}
                                    >
                                        Objetivos
                                    </TableCell>
                                    <TableCell>
                                        <ul style={{ margin: 0, paddingLeft: 18 }}>
                                            {proyecto.objetivos
                                                .filter(item => item.tipoob !== 3)
                                                .map((o, i) => (
                                                    <li key={i}>{o.descripcionob}</li>
                                                ))}
                                        </ul>
                                    </TableCell>
                                </TableRow>

                                <TableRow>
                                    <TableCell
                                        sx={{
                                            bgcolor: rojoTotal,
                                            color: '#fff',
                                            fontWeight: 'bold',
                                            verticalAlign: 'top'
                                        }}
                                    >
                                        Metas
                                    </TableCell>
                                    <TableCell>
                                        <ul style={{ margin: 0, paddingLeft: 18 }}>
                                            {proyecto.objetivos
                                                .filter(item => item.tipoob === 3)
                                                .map((o, i) => (
                                                    <li key={i}>{o.descripcionob}</li>
                                                ))}
                                        </ul>
                                    </TableCell>
                                </TableRow>

                                <TableRow>
                                    <TableCell
                                        sx={{
                                            bgcolor: rojoTotal,
                                            color: '#fff',
                                            fontWeight: 'bold',
                                            verticalAlign: 'top'
                                        }}
                                    >
                                        Indicadores
                                    </TableCell>
                                    <TableCell>
                                        <ul style={{ margin: 0, paddingLeft: 18 }}>
                                            {proyecto.indicadores
                                                .map((o, i) => (
                                                    <li key={i}><strong>Indicador:</strong> {o.nombreind} <strong>Periodicidad:</strong> {o.periodicidadind} <strong>Descripcion:</strong> {o.descripcioncal}</li>
                                                ))}
                                        </ul>
                                    </TableCell>


                                </TableRow>

                                { }
                                <TableRow>
                                    <TableCell
                                        sx={{
                                            bgcolor: rojoTotal,
                                            color: '#fff',
                                            fontWeight: 'bold',
                                            verticalAlign: 'top'
                                        }}
                                    >
                                        Justificación
                                    </TableCell>
                                    <TableCell>
                                        {proyecto?.justificacionpr || '-'}
                                    </TableCell>
                                </TableRow>

                            </TableBody>
                        </Table>
                    </TableContainer>



                    { }
                    <Box sx={{ mt: 3, mx: 2 }}>
                        { }
                        <Box sx={{ bgcolor: rojoHeader, p: 1 }}>
                            <Typography sx={{ color: '#fff', fontWeight: 'bold', textAlign: 'center' }}>
                                Actividades
                            </Typography>
                        </Box>

                        <TableContainer component={Paper}>
                            <Table size="small">
                                <TableHead>
                                    <TableRow sx={{ bgcolor: rojoTotal }}>
                                        <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}>
                                            Actividad
                                        </TableCell>
                                        <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}>
                                            Fecha Inicio
                                        </TableCell>
                                        <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}>
                                            Fecha Fin
                                        </TableCell>
                                        <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}>
                                            Descripción Actividad
                                        </TableCell>
                                        <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}>
                                            Responsable
                                        </TableCell>
                                        <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}>
                                            Dedicacion de personal
                                        </TableCell>
                                        <TableCell sx={{ color: '#fff', fontWeight: 'bold', bgcolor: rojoTotal }}>
                                            Erogacion
                                        </TableCell>

                                    </TableRow>
                                </TableHead>

                                <TableBody>
                                    {proyecto.actividades && proyecto.actividades.length > 0 ? (
                                        proyecto.actividades.map((act, i) => {

                                            const ded = dedicaciones?.[act.idactividad] || [];
                                            const ero = erogaciones?.[act.idactividad] || [];
                                            const ind = indicadoresAct?.[act.idactividad] || [];

                                            return (
                                                <React.Fragment key={i}>
                                                    { }
                                                    <TableRow>
                                                        <TableCell sx={{ verticalAlign: 'top' }}>{act.nombreact}</TableCell>
                                                        <TableCell sx={{ verticalAlign: 'top' }}>{act.fechainiact}</TableCell>
                                                        <TableCell sx={{ verticalAlign: 'top' }}>{act.fechafinact}</TableCell>
                                                        <TableCell sx={{ verticalAlign: 'top' }}>{act.descripcionact}</TableCell>
                                                        <TableCell sx={{ verticalAlign: 'top' }}>
                                                            {getNombrePorStr(responsables, act.responsableact)}
                                                        </TableCell>
                                                        <TableCell>
                                                            {ded.length > 0 ? (
                                                                <Table size="small" sx={{ mt: 1 }}>
                                                                    <TableHead>
                                                                        <TableRow>
                                                                            <TableCell>Nombre / Cargo</TableCell>
                                                                            <TableCell>Año</TableCell>
                                                                            <TableCell>Horas</TableCell>
                                                                            <TableCell>Cant.</TableCell>
                                                                        </TableRow>
                                                                    </TableHead>
                                                                    <TableBody>
                                                                        {ded.map((d, idx) =>
                                                                            d.horas?.map((h, j) => (
                                                                                <TableRow key={`${idx}-${j}`}>
                                                                                    <TableCell>
                                                                                        {d.nombreparticpprs !== 'Sin Definir'
                                                                                            ? getNombrePorStr(responsables, d.nombreparticpprs)
                                                                                            : d.cargoparticprs}
                                                                                    </TableCell>
                                                                                    <TableCell>{h.id.agno}</TableCell>
                                                                                    <TableCell>{h.horas ?? '-'}</TableCell>
                                                                                    <TableCell>{h.cantPer ?? '-'}</TableCell>
                                                                                </TableRow>
                                                                            ))
                                                                        )}
                                                                    </TableBody>
                                                                </Table>
                                                            ) : (
                                                                <Typography color="text.secondary">
                                                                    No hay dedicación registrada
                                                                </Typography>
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            {ero.length > 0 ? (
                                                                <Table size="small" sx={{ mt: 1 }}>
                                                                    <TableHead>
                                                                        <TableRow>
                                                                            <TableCell>Rubro</TableCell>
                                                                            <TableCell>Año</TableCell>
                                                                            <TableCell>Valor</TableCell>
                                                                            <TableCell>Observación</TableCell>
                                                                        </TableRow>
                                                                    </TableHead>
                                                                    <TableBody>
                                                                        {ero.map((e, idx) => (
                                                                            <TableRow key={idx}>
                                                                                <TableCell>
                                                                                    {rubros.find(r => r.id === parseInt(e.rubropl))?.name}
                                                                                </TableCell>
                                                                                <TableCell>{e.agno}</TableCell>
                                                                                <TableCell>
                                                                                    {Number(e.valor).toLocaleString('es-CO', {
                                                                                        style: 'currency',
                                                                                        currency: 'COP',
                                                                                    })}
                                                                                </TableCell>
                                                                                <TableCell>{e.observacionpl}</TableCell>
                                                                            </TableRow>
                                                                        ))}
                                                                    </TableBody>
                                                                </Table>
                                                            ) : (
                                                                <Typography color="text.secondary">
                                                                    No hay erogaciones registradas
                                                                </Typography>
                                                            )}
                                                        </TableCell>

                                                    </TableRow>



                                                </React.Fragment>
                                            );
                                        })
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={4} align="center">
                                                No hay actividades registradas
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Box>



                    { }
                    <Box
                        sx={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: 2,
                            p: 2,
                            mt: 2,
                        }}
                    >
                        <Button
                            variant="contained"
                            color="error"
                            onClick={() => setModalResumen(false)}
                        >
                            Cerrar
                        </Button>
                        <Button
                            variant="contained"
                            color="success"
                            onClick={exportarResumenProyectoExcel}
                        >
                            Exportar a Excel
                        </Button>
                        <Button
                            variant="contained"
                            color="success"
                            onClick={exportarResumenProyectoWord}
                        >
                            Exportar a Word
                        </Button>
                    </Box>
                </Box>
            </Modal>

        </DashboardContent>
    );
}