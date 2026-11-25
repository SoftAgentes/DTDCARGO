import {useState} from 'react';
import {LocaleProvider} from '@/lib/i18n';
import * as d from './nomina-paneles-datos';
import {AmonestacionDrawer} from '@/app/studio/(app)/nomina/_components/AmonestacionDrawer';
import {AsistenciaDrawer} from '@/app/studio/(app)/nomina/_components/AsistenciaDrawer';
import {CuotaPrestamoDrawer} from '@/app/studio/(app)/nomina/_components/CuotaPrestamoDrawer';
import {EditarEmpleadoDrawer} from '@/app/studio/(app)/nomina/_components/EditarEmpleadoDrawer';
import {EmpleadoDrawer} from '@/app/studio/(app)/nomina/_components/EmpleadoDrawer';
import {EnviarComunicacionDrawer} from '@/app/studio/(app)/nomina/_components/EnviarComunicacionDrawer';
import {FeriadoDrawer} from '@/app/studio/(app)/nomina/_components/FeriadoDrawer';
import {GenerarCorteDrawer} from '@/app/studio/(app)/nomina/_components/GenerarCorteDrawer';
import {GenerarFiniquitoDrawer} from '@/app/studio/(app)/nomina/_components/GenerarFiniquitoDrawer';
import {GenerarInvitacionDrawer} from '@/app/studio/(app)/nomina/_components/GenerarInvitacionDrawer';
import {PagoPrestadorDrawer} from '@/app/studio/(app)/nomina/_components/PagoPrestadorDrawer';
import {PrestadorDrawer} from '@/app/studio/(app)/nomina/_components/PrestadorDrawer';
import {PrestamoDrawer} from '@/app/studio/(app)/nomina/_components/PrestamoDrawer';
import {PuestoDrawer} from '@/app/studio/(app)/nomina/_components/PuestoDrawer';
import {ReglasDrawer} from '@/app/studio/(app)/nomina/_components/ReglasDrawer';
import {RevisarSolicitudDrawer} from '@/app/studio/(app)/nomina/_components/RevisarSolicitudDrawer';
export const escenarios=['Amonestacion','Asistencia','AsistenciaEditar','CuotaPrestamo','EditarEmpleadoCarga','EditarEmpleadoError','EditarEmpleado','Empleado','EmpleadoAcceso','EmpleadoEditar','EmpleadoExito','EnviarComunicacion','EnviarComunicacionExito','Feriado','GenerarCorte','GenerarCorteSinReglas','GenerarFiniquito','GenerarFiniquitoSinReglas','GenerarInvitacion','GenerarInvitacionExito','PagoPrestador','Prestador','PrestadorEditar','Prestamo','Puesto','PuestoEditar','Reglas','ReglasSinAmpliada','RevisarSolicitudCarga','RevisarSolicitudError','RevisarSolicitud','RevisarSolicitudRechazo','RevisarSolicitudExito'] as const;
export function NominaPanelFixture(){
 const [open,setOpen]=useState(false);const close=()=>setOpen(false);const kind=typeof location==='undefined'?'Feriado':new URLSearchParams(location.search).get('kind')??'Feriado';
 let panel;
 switch(kind){
 case 'Amonestacion':panel=<AmonestacionDrawer employees={d.employees} onClose={close}/>;break;
 case 'Asistencia':case 'AsistenciaEditar':panel=<AsistenciaDrawer record={kind.endsWith('Editar')?d.attendance:null} employees={d.employees} employeeName={d.employees[0].full_name} onClose={close}/>;break;
 case 'CuotaPrestamo':panel=<CuotaPrestamoDrawer loan={d.loan} onClose={close}/>;break;
 case 'EditarEmpleado':case 'EditarEmpleadoCarga':case 'EditarEmpleadoError':panel=<EditarEmpleadoDrawer employeeId="e-1" positions={d.positions} onClose={close}/>;break;
 case 'Empleado':case 'EmpleadoAcceso':case 'EmpleadoEditar':case 'EmpleadoExito':panel=<EmpleadoDrawer employee={kind.endsWith('Editar')?d.employee:null} positions={d.positions} canManageUsers={kind==='EmpleadoAcceso'||kind==='EmpleadoExito'} onClose={close}/>;break;
 case 'EnviarComunicacion':case 'EnviarComunicacionExito':panel=<EnviarComunicacionDrawer employees={d.employees} onClose={close}/>;break;
 case 'Feriado':panel=<FeriadoDrawer onClose={close}/>;break;
 case 'GenerarCorte':case 'GenerarCorteSinReglas':panel=<GenerarCorteDrawer rules={kind.endsWith('SinReglas')?null:d.rules} onClose={close}/>;break;
 case 'GenerarFiniquito':case 'GenerarFiniquitoSinReglas':panel=<GenerarFiniquitoDrawer employees={d.employees} rules={kind.endsWith('SinReglas')?null:d.rules} onClose={close}/>;break;
 case 'GenerarInvitacion':case 'GenerarInvitacionExito':panel=<GenerarInvitacionDrawer onClose={close}/>;break;
 case 'PagoPrestador':panel=<PagoPrestadorDrawer contractors={Array.from({length:30},(_,i)=>({...d.contractor,id:`c-${i}`}))} onClose={close}/>;break;
 case 'Prestador':case 'PrestadorEditar':panel=<PrestadorDrawer contractor={kind.endsWith('Editar')?d.contractor:null} onClose={close}/>;break;
 case 'Prestamo':panel=<PrestamoDrawer employees={d.employees} onClose={close}/>;break;
 case 'Puesto':case 'PuestoEditar':panel=<PuestoDrawer position={kind.endsWith('Editar')?d.position:null} onClose={close}/>;break;
 case 'Reglas':case 'ReglasSinAmpliada':panel=<ReglasDrawer rules={d.rules} ampliada={kind==='Reglas'} onClose={close}/>;break;
 default:panel=<RevisarSolicitudDrawer registration={d.registration} onClose={close}/>;
 }
 return <LocaleProvider locale="es-VE" region="ve"><main><button onClick={()=>setOpen(true)}>Abrir panel ficticio</button>{open&&panel}</main></LocaleProvider>;
}