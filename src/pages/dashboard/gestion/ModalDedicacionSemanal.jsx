import React, { useEffect, useState } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from "@mui/material";
import axios from "axios";
import { API_BASE_URL } from "src/config/api";
import responsablesLocal from 'src/assets/data/responsables.json';

const parseFechaLocal = (fechaStr) => {
    if (!fechaStr) return new Date(NaN);
    const soloFecha = String(fechaStr).split('T')[0];
    return new Date(`${soloFecha}T00:00:00`);
};

const formatFechaLocalISO = (dateObj) => {
    if (!(dateObj instanceof Date) || isNaN(dateObj.getTime())) return '';
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const ModalDedicacionSemanal = ({
    idPersona,
    open,
    onClose,
    fechaInicio,
    fechaFin,
    onConfirm,
    idActividad,
    idPersonal,
    tipo,
}) => {
    const [dedicaciones, setDedicaciones] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!open) {
            setDedicaciones([]);
            return () => { };
        }

        if (idActividad && idPersonal) {
            cargarDedicacionesExistentes();
        } else if (fechaInicio && fechaFin) {
            calcularSemanasPorAnio();
        }

        return () => setDedicaciones([]);
    }, [open]);

    const [responsables, setResponsables] = useState([]);

    useEffect(() => {
        const fetchResponsables = async () => {
            try {
                const res = await fetch(`${API_BASE_URL}/responsables`);
                if (!res.ok) throw new Error("Error al consultar API de responsables");
                const data = await res.json();

                let responsablesOrdenados = [];

                if (Array.isArray(data) && data.length > 0) {
                    responsablesOrdenados = [...data].sort((a, b) =>
                        a.nombres.localeCompare(b.nombres, "es", { sensitivity: "base" })
                    );
                } else {
                    console.warn("API sin datos. Cargando responsables desde archivo local.");
                    responsablesOrdenados = [...responsablesLocal].sort((a, b) =>
                        a.nombres.localeCompare(b.nombres, "es", { sensitivity: "base" })
                    );
                }

                setResponsables(responsablesOrdenados);
            } catch (error) {
                console.warn("Fallo al consultar API. Cargando responsables locales:", error);
                const localesOrdenados = [...responsablesLocal].sort((a, b) =>
                    a.nombres.localeCompare(b.nombres, "es", { sensitivity: "base" })
                );
                setResponsables(localesOrdenados);
            }
        };

        fetchResponsables();
    }, []);

    const getNombrePersona = (codEmp) => {
        const persona = responsables.find(r => Number(r.cod_emp) === Number(codEmp));
        return persona ? persona.nomEmp + " " + persona.ap1Emp + " " + persona.ap2Emp : '';
    };

    const cargarDedicacionesExistentes = async () => {
        try {
            setLoading(true);

            const [resDed, resHoras] = await Promise.all([
                axios.get(`${API_BASE_URL}/dedicacion-semanal/actividad/${idActividad}/personal/${idPersonal}`),
                axios.get(`${API_BASE_URL}/horas-personal/personal/${idPersonal}`)
            ]);

            const horasPorAnio = resHoras.data?.reduce((acc, h) => {
                acc[h.id.agno] = h.cantPer || 1;
                return acc;
            }, {}) || {};

            const inicioGlobal = parseFechaLocal(fechaInicio);
            const finGlobal = parseFechaLocal(fechaFin);
            const aniosNecesarios = [];
            let current = new Date(inicioGlobal.getFullYear(), 0, 1);

            while (current.getFullYear() <= finGlobal.getFullYear()) {
                aniosNecesarios.push(current.getFullYear());
                current = new Date(current.getFullYear() + 1, 0, 1);
            }

            const existentesMap = {};
            if (resDed.data?.length > 0) {
                resDed.data.forEach((d) => {
                    existentesMap[d.agno] = {
                        iddedicacion: d.id,
                        agno: d.agno,
                        fechaInicioAnual: d.fechaInicio ? String(d.fechaInicio).split('T')[0] : '',
                        fechaFinAnual: d.fechaFin ? String(d.fechaFin).split('T')[0] : '',
                        semanasCalculadas: d.semanasCalculadas,
                        horasPorSemana: d.horasPorSemana !== null && d.horasPorSemana !== undefined ? Number(d.horasPorSemana) : "",
                        CantPer: d.cantPer || horasPorAnio[d.agno] || 1,
                        horasTotales: d.horasTotales,
                    };
                });
            }

            const dataFinal = aniosNecesarios.map((year) => {
                if (existentesMap[year]) {
                    return existentesMap[year];
                } else {
                    const startOfYear = new Date(year, 0, 1) < inicioGlobal ? inicioGlobal : new Date(year, 0, 1);
                    const endOfYear = new Date(year, 11, 31) > finGlobal ? finGlobal : new Date(year, 11, 31);
                    const diffDays = (endOfYear - startOfYear) / (1000 * 60 * 60 * 24);
                    const weeks = Math.max(0, Math.ceil(diffDays / 7) + 1);

                    return {
                        agno: year,
                        fechaInicioAnual: formatFechaLocalISO(startOfYear),
                        fechaFinAnual: formatFechaLocalISO(endOfYear),
                        semanasCalculadas: weeks,
                        horasPorSemana: "",
                        CantPer: tipo === "cargo" ? "" : 1,
                        horasTotales: 0,
                        iddedicacion: null
                    };
                }
            });

            setDedicaciones(dataFinal);
        } catch (err) {
            console.error("Error cargando dedicaciones:", err);
            calcularSemanasPorAnio();
        } finally {
            setLoading(false);
        }
    };

    const calcularSemanasPorAnio = () => {
        const inicioGlobal = parseFechaLocal(fechaInicio);
        const finGlobal = parseFechaLocal(fechaFin);
        if (isNaN(inicioGlobal) || isNaN(finGlobal)) return;

        const result = [];
        let year = inicioGlobal.getFullYear();
        const endYear = finGlobal.getFullYear();

        while (year <= endYear) {
            const startOfYear = new Date(year, 0, 1) < inicioGlobal ? inicioGlobal : new Date(year, 0, 1);
            const endOfYear = new Date(year, 11, 31) > finGlobal ? finGlobal : new Date(year, 11, 31);

            const diffDays = (endOfYear - startOfYear) / (1000 * 60 * 60 * 24);
            const weeks = Math.max(1, Math.ceil(diffDays / 7));

            result.push({
                agno: year,
                fechaInicioAnual: formatFechaLocalISO(startOfYear),
                fechaFinAnual: formatFechaLocalISO(endOfYear),
                semanasCalculadas: weeks,
                horasPorSemana: "",
                CantPer: tipo === "cargo" ? "" : 1,
                horasTotales: 0,
            });

            year += 1;
        }

        setDedicaciones(result);
    };

    const handleDateChange = (agno, field, value) => {
        const minGlobal = String(fechaInicio).split('T')[0];
        const maxGlobal = String(fechaFin).split('T')[0];

        setDedicaciones((prev) =>
            prev.map((item) => {
                if (item.agno !== agno) return item;

                const minPermitidoParaEsteAgno = [agno + "-01-01", minGlobal].sort().reverse()[0];
                const maxPermitidoParaEsteAgno = [agno + "-12-31", maxGlobal].sort()[0];

                let newInicio = item.fechaInicioAnual;
                let newFin = item.fechaFinAnual;

                if (field === 'inicio') {
                    newInicio = value;
                    if (newInicio < minPermitidoParaEsteAgno) newInicio = minPermitidoParaEsteAgno;
                    if (newInicio > maxPermitidoParaEsteAgno) newInicio = maxPermitidoParaEsteAgno;
                    if (newInicio > newFin) newFin = newInicio;
                }

                if (field === 'fin') {
                    newFin = value;
                    if (newFin > maxPermitidoParaEsteAgno) newFin = maxPermitidoParaEsteAgno;
                    if (newFin < minPermitidoParaEsteAgno) newFin = minPermitidoParaEsteAgno;
                    if (newFin < newInicio) newInicio = newFin;
                }

                const dateI = parseFechaLocal(newInicio);
                const dateF = parseFechaLocal(newFin);
                const diffDays = (dateF - dateI) / (1000 * 60 * 60 * 24);
                const weeks = Math.max(0, Math.ceil(diffDays / 7) + 1);
                const horasNum = item.horasPorSemana === "" ? 0 : Number(item.horasPorSemana || 0);
                const cantNum = item.CantPer === "" ? 0 : Number(item.CantPer || 1);

                return {
                    ...item,
                    fechaInicioAnual: newInicio,
                    fechaFinAnual: newFin,
                    semanasCalculadas: weeks,
                    horasTotales: weeks * horasNum * cantNum
                };
            })
        );
    };

    const handleHorasChange = (agno, value) => {
        if (value !== "" && Number(value) < 0) return;

        const horasVal = value === "" ? "" : Number(value);
        const horasNum = horasVal === "" ? 0 : horasVal;

        setDedicaciones((prev) =>
            prev.map((item) => {
                if (item.agno !== agno) return item;
                const cantNum = item.CantPer === "" ? 0 : Number(item.CantPer || 1);
                return {
                    ...item,
                    horasPorSemana: horasVal,
                    horasTotales: item.semanasCalculadas * horasNum * cantNum,
                };
            })
        );
    };

    const handleCantidadChange = (agno, value) => {
        if (value !== "" && Number(value) < 0) return;

        const cantVal = value === "" ? "" : Number(value);
        const cantNum = cantVal === "" ? 0 : cantVal;

        setDedicaciones((prev) =>
            prev.map((item) => {
                if (item.agno !== agno) return item;
                const horasNum = item.horasPorSemana === "" ? 0 : Number(item.horasPorSemana || 0);
                return {
                    ...item,
                    CantPer: cantVal,
                    horasTotales: item.semanasCalculadas * horasNum * cantNum,
                };
            })
        );
    };

    const handleConfirm = () => {
        const faltantes = dedicaciones.filter(
            (d) =>
                d.horasPorSemana === "" ||
                d.horasPorSemana === null ||
                d.horasPorSemana === undefined ||
                Number(d.horasPorSemana) < 0 ||
                (tipo === "cargo" && (d.CantPer === "" || d.CantPer === null || Number(d.CantPer) <= 0))
        );
        if (faltantes.length > 0) {
            alert("Debe ingresar horas (0 o mayor) y cantidad válida (si aplica) para todos los años antes de continuar.");
            return;
        }

        const dedicacionesNormalizadas = dedicaciones.map((d) => ({
            ...d,
            horasPorSemana: Number(d.horasPorSemana),
            CantPer: tipo === "cargo" ? Number(d.CantPer) : 1,
            horasTotales:
                d.semanasCalculadas *
                Number(d.horasPorSemana) *
                (tipo === "cargo" ? Number(d.CantPer) : 1),
        }));

        onConfirm(dedicacionesNormalizadas);
        handleClose();
    };

    const handleClose = () => {
        setDedicaciones([]);
        onClose();
    };

    const minGlobalStr = fechaInicio ? String(fechaInicio).split('T')[0] : '';
    const maxGlobalStr = fechaFin ? String(fechaFin).split('T')[0] : '';

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
            <DialogTitle>
                <Typography sx={{ textTransform: "none" }} variant="h5" mb={2}>
                    Dedicación Semanal {
                        getNombrePersona(idPersona?.trim())
                            .toLowerCase()
                            .replace(/\b\w/g, (l) => l.toUpperCase())
                    }
                </Typography>
            </DialogTitle>

            <DialogContent>
                {!loading ? (
                    <>
                        <Typography variant="body2" mb={2}>
                            El sistema calcula automáticamente las semanas activas por año (puede ingresar 0 si no tiene dedicación en un año específico).{" "}
                            {tipo === "cargo"
                                ? "Ingrese también la cantidad de personas por año."
                                : "Las personas individuales siempre se consideran con cantidad 1."}
                        </Typography>

                        <Table>
                            <TableHead>
                                <TableRow>
                                    <TableCell align="center"><b>Año</b></TableCell>
                                    <TableCell align="center"><b>Rango</b></TableCell>
                                    <TableCell align="center"><b>Semanas</b></TableCell>
                                    <TableCell align="center"><b>Horas/semana</b></TableCell>
                                    {tipo === "cargo" && (
                                        <TableCell align="center"><b>Cant. Personas</b></TableCell>
                                    )}
                                    <TableCell align="center"><b>Horas Totales</b></TableCell>
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {dedicaciones.map((row) => {
                                    const minFila = [row.agno + "-01-01", minGlobalStr].sort().reverse()[0];
                                    const maxFila = [row.agno + "-12-31", maxGlobalStr].sort()[0];

                                    return (
                                        <TableRow key={row.agno}>
                                            <TableCell align="center">{row.agno}</TableCell>
                                            <TableCell align="center">
                                                <TextField
                                                    type="date"
                                                    size="small"
                                                    value={row.fechaInicioAnual}
                                                    onChange={(e) => handleDateChange(row.agno, 'inicio', e.target.value)}
                                                    slotProps={{
                                                        htmlInput: { min: minFila, max: maxFila }
                                                    }}
                                                    sx={{ width: 130, mb: 1 }}
                                                />
                                                <br />
                                                <TextField
                                                    type="date"
                                                    size="small"
                                                    value={row.fechaFinAnual}
                                                    onChange={(e) => handleDateChange(row.agno, 'fin', e.target.value)}
                                                    slotProps={{
                                                        htmlInput: { min: minFila, max: maxFila }
                                                    }}
                                                    sx={{ width: 130 }}
                                                />
                                            </TableCell>
                                            <TableCell align="center">{row.semanasCalculadas}</TableCell>
                                            <TableCell align="center">
                                                <TextField
                                                    type="number"
                                                    size="small"
                                                    inputProps={{ min: 0 }}
                                                    value={row.horasPorSemana}
                                                    onChange={(e) =>
                                                        handleHorasChange(row.agno, e.target.value)
                                                    }
                                                    sx={{ width: 100 }}
                                                />
                                            </TableCell>

                                            {tipo === "cargo" && (
                                                <TableCell align="center">
                                                    <TextField
                                                        type="number"
                                                        size="small"
                                                        inputProps={{ min: 1 }}
                                                        value={row.CantPer}
                                                        onChange={(e) =>
                                                            handleCantidadChange(row.agno, e.target.value)
                                                        }
                                                        sx={{ width: 80 }}
                                                    />
                                                </TableCell>
                                            )}

                                            <TableCell align="center">{row.horasTotales}</TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </>
                ) : (
                    <Typography>Cargando...</Typography>
                )}
            </DialogContent>

            <DialogActions>
                <Button onClick={handleClose}>Cancelar</Button>
                <Button
                    variant="contained"
                    color="primary"
                    onClick={handleConfirm}
                    disabled={dedicaciones.length === 0 || loading}
                >
                    Confirmar
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ModalDedicacionSemanal;