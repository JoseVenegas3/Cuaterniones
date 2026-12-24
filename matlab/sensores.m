function [m, beta] = sensores(k, q, w, giro, beta, z, P) %#codegen
%SENSORES Mediciones en la muestra k (0, 1, 2...).
%   giro: integral de w durante el último intervalo.  z: 15 normales estándar.
%   m = [wGiro(3); bMag(3); bSol(3); qEstrellas(4); haySol; hayEstrellas]
t = k*P.Ts; A = matriz_actitud(q); B = ambiente(t, P); nB = norm(B);
if k == 0
    beta = P.sigmaSesgo0 * z(1:3);
    wGiro = w + beta;
else                                       % giróscopo: modelo de Farrenkopf
    previa = beta;
    beta = beta + P.giroSigmaU*sqrt(P.Ts)*z(4:6);
    wGiro = giro/P.Ts + (previa + beta)/2 + sqrt(P.giroSigmaV^2/P.Ts + P.giroSigmaU^2*P.Ts/12)*z(1:3);
end
bMag = A*B/nB + P.magSigma/nB*z(7:9);
bSol = A*P.sol + P.solSigma*z(10:12); bSol = bSol/norm(bSol);
d = P.estSigma .* z(13:15);
qEst = producto_q([d/2; 1], q); qEst = qEst/norm(qEst);
haySol = ~(t >= P.eclipseDesde && t < P.eclipseHasta);
hayEst = P.usarEstrellas ~= 0 && norm(w) < P.estGiroMax && k > 0;
m = [wGiro; bMag; bSol; qEst; double(haySol); double(hayEst)];
end
