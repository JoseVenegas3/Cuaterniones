function verificar_entorno()
%VERIFICAR_ENTORNO Mide cuánto se aparta el entorno simplificado de modelos de referencia.
aqui = fileparts(mfilename('fullpath')); addpath(aqui); P = cargar_mision();
R = [cos(P.tierra0) sin(P.tierra0) 0; -sin(P.tierra0) cos(P.tierra0) 0; 0 0 1];
C = dcmeci2ecef('IAU-2000/2006', [2027 1 4 12 0 0]);
a = acosd(min(1, (trace(R'*C) - 1)/2));
fprintf('Rotación terrestre contra dcmeci2ecef: %.3f grados (incluye la precesión, que no se modela)\n', a);
e = []; d = [];
for t = 0:300:P.duracion
    [B, rhat] = entorno_mision(t, P); f = P.tierra0 + P.giroTierra*t;
    T = [cos(f) sin(f) 0; -sin(f) cos(f) 0; 0 0 1]; p = T*rhat*P.r;
    la = asin(p(3)/P.r); lo = atan2(p(2), p(1));
    N = igrfmagm(P.altura, rad2deg(la), rad2deg(lo), 2027)'*1e-9;           % norte, este, abajo
    NED = [-sin(la)*cos(lo) -sin(la)*sin(lo) cos(la); -sin(lo) cos(lo) 0; -cos(la)*cos(lo) -cos(la)*sin(lo) -sin(la)];
    b = NED*T*B; e(end+1) = acosd(b'*N/norm(b)/norm(N)); d(end+1) = norm(b)/norm(N) - 1; %#ok<AGROW>
end
fprintf('Dipolo contra IGRF completo en la órbita: dirección %.1f grados RMS (máx %.1f), módulo %.0f %% RMS\n', rms(e), max(e), 100*rms(d));
if a > 0.5 || rms(e) > 15, error('verificar_entorno:falla', 'El entorno se aparta más de lo previsto.'); end
end
