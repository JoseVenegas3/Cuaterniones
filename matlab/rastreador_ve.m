function [ve, aSol, aBorde] = rastreador_ve(q, rhat, luz, P) %#codegen
%RASTREADOR_VE Dice si ni el Sol ni la Tierra encandilan al rastreador de estrellas.
%   P.montaje: [azimut; elevación] de su eje en el cuerpo, en grados.
%   aSol, aBorde: ángulo del eje al Sol y al borde de la Tierra, en radianes.
az = deg2rad(P.montaje(1)); el = deg2rad(P.montaje(2)); A = matriz_actitud(q);
eje = [cos(el)*cos(az); cos(el)*sin(az); sin(el)];
aSol = acos(max(-1, min(1, eje'*(A*P.sol))));
aBorde = acos(max(-1, min(1, -eje'*(A*rhat)))) - asin(P.radioTierra/P.r);
ve = ~(luz && aSol < P.exclusionSol) && aBorde >= P.exclusionTierra;
end
