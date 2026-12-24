function P = cargar_adcs()
%CARGAR_ADCS Parámetros del lazo completo: sensores, estimador y control.
%   Parte de cargar_escenario('maniobra') y agrega el bloque "adcs" de
%   web/escenarios.json. P.fuente: 0 exacta, 1 TRIAD, 2 método q, 3 MEKF.
aqui = fileparts(mfilename('fullpath'));
P = cargar_escenario('maniobra');
D = jsondecode(fileread(fullfile(aqui, '..', 'web', 'escenarios.json')));
a = D.adcs; s = a.sensores;
P.duracion = a.duracion; P.Ts = a.Ts; P.paso = a.Ts/a.subpasos; P.gradiente = 1;
P.q0 = a.q0/norm(a.q0); P.w0 = a.w0; P.qRef = a.qRef/norm(a.qRef); P.kp = a.kp; P.kd = a.kd;
P.sol = a.sol/norm(a.sol); P.fuente = a.fuente; P.usarEstrellas = a.usarEstrellas;
P.eclipseDesde = a.eclipseDesde; P.eclipseHasta = a.eclipseHasta; P.confianza = a.confianza;
P.giroSigmaV = s.giroSigmaV; P.giroSigmaU = s.giroSigmaU; P.sigmaSesgo0 = deg2rad(s.sesgoInicialGrados);
P.magSigma = s.magSigma; P.solSigma = deg2rad(s.solSigmaGrados);
P.estSigma = deg2rad(s.estrellasSigmaSegundos/3600); P.estGiroMax = deg2rad(s.estrellasGiroMaxGrados);
P.ruido = readmatrix(fullfile(aqui, 'referencia', 'adcs_ruido.csv'));
end
