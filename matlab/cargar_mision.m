function P = cargar_mision(falla, tFalla)
%CARGAR_MISION Parámetros de la misión completa, del bloque "mision" del JSON.
%   P = CARGAR_MISION()              misión nominal
%   P = CARGAR_MISION(falla, t)      falla desde t segundos: 1 rueda y, 2 salto del
%                                    sesgo, 3 rastreador de estrellas, 4 magnetorques
aqui = fileparts(mfilename('fullpath'));
P = cargar_adcs();                       % satélite, órbita y sensores
D = jsondecode(fileread(fullfile(aqui, '..', 'web', 'escenarios.json'))); a = D.mision;
P.duracion = a.duracion; P.Ts = a.Ts; P.paso = a.Ts/a.subpasos; P.confianza = 1; P.usarEstrellas = 1;
P.q0 = a.q0/norm(a.q0); P.w0 = deg2rad(a.w0Grados);
P.falla = a.falla; P.tFalla = a.tFalla; P.saltoSesgo = deg2rad(a.saltoSesgoGrados);
if nargin > 0, P.falla = falla; end
if nargin > 1, P.tFalla = tFalla; end
P.wn = a.wn; P.zeta = a.zeta; P.giroMax = deg2rad(a.giroMaxGrados);
P.kFrenado = a.kFrenado; P.kDescarga = a.kDescarga; P.umbralFrenado = deg2rad(a.umbralFrenadoGrados);
P.dipoloResidual = a.dipoloResidual; P.descarga = a.descarga; P.vigilancia = a.vigilancia;
P.encandila = a.encandila; P.montaje = a.montajeGrados;       % rastreador: [azimut; elevación]
P.exclusionSol = deg2rad(a.exclusionSolGrados); P.exclusionTierra = deg2rad(a.exclusionTierraGrados);
% --- Fecha, Sol y órbita con el efecto secular de J2 ---
f = a.inicioUTC;
jd = 367*f(1) - floor(7*(f(1) + floor((f(2)+9)/12))/4) + floor(275*f(2)/9) + f(3) + 1721013.5 + (f(4) + (f(5) + f(6)/60)/60)/24;
n = jd - 2451545; g = deg2rad(357.528 + 0.9856003*n); e = deg2rad(23.439 - 4e-7*n);
l = deg2rad(280.46 + 0.9856474*n + 1.915*sin(g) + 0.02*sin(2*g));
P.sol = [cos(l); cos(e)*sin(l); sin(e)*sin(l)];
P.r = P.radioTierra + P.altura; n0 = sqrt(P.mu/P.r^3); i = P.inclinacion;
j = 1.5*a.J2*n0*(P.radioTierra/P.r)^2;
P.nodo0 = atan2(P.sol(2), P.sol(1)) + deg2rad((a.horaNodo - 12)*15);
P.dNodo = -j*cos(i); P.n = n0 + j*(4*cos(i)^2 - 1); P.u0 = deg2rad(a.u0Grados);
P.tierra0 = deg2rad(mod(280.46061837 + 360.98564736629*n, 360)); P.giroTierra = deg2rad(360.98564736629)/86400;
P.dipoloTierra = a.dipoloTierra*(a.radioIGRF/P.r)^3;
s = deg2rad(a.sitioGrados); P.sitio = P.radioTierra*[cos(s(1))*cos(s(2)); cos(s(1))*sin(s(2)); sin(s(1))];
P.ruido = generar_ruido(round(P.duracion/P.Ts) + 1, a.semilla);
end
