function [B, rhat, normal, vista, elevacion, luz] = entorno_mision(t, P) %#codegen
%ENTORNO_MISION Campo magnético, posición, luz y vista de Santiago, en ejes inerciales.
u = P.u0 + P.n*t; ci = cos(P.inclinacion); si = sin(P.inclinacion);
Rn = girar_z(P.nodo0 + P.dNodo*t); Rt = girar_z(P.tierra0 + P.giroTierra*t);
rhat = Rn*[cos(u); sin(u)*ci; sin(u)*si];
normal = Rn*[0; -si; ci];
G = Rt*P.dipoloTierra;                   % dipolo inclinado: IGRF de grado 1
B = 3*(G'*rhat)*rhat - G;
pos = P.r*rhat; c = pos'*P.sol;
luz = ~(c < 0 && norm(pos - c*P.sol) < P.radioTierra);   % sombra cilíndrica
sitio = Rt*P.sitio; v = sitio - pos; d = norm(v); vista = v/d;
elevacion = asin(-(v'*sitio)/d/P.radioTierra);
end

function R = girar_z(a)
R = [cos(a) -sin(a) 0; sin(a) cos(a) 0; 0 0 1];
end
