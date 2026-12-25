function [m, beta] = sensores(k, q, w, giro, beta, z, P) %#codegen
%SENSORES Mediciones del lazo adcs_completo en la muestra k. Ver medir.m.
t = k*P.Ts;
haySol = ~(t >= P.eclipseDesde && t < P.eclipseHasta);
[m, beta] = medir(k, q, w, giro, beta, z, ambiente(t, P), P.sol, haySol, P);
end
