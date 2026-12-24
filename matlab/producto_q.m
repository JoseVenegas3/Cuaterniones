function r = producto_q(p, q) %#codegen
%PRODUCTO_Q Producto p ⊗ q de Markley y Crassidis (escalar al final).
%   Cumple A(p ⊗ q) = A(p) A(q). Equivale a quatmultiply(q, p), con los
%   factores al revés y el escalar primero: ver ej01_convenciones.
r = [p(4)*q(1:3) + q(4)*p(1:3) - cross(p(1:3), q(1:3))
     p(4)*q(4) - p(1:3)'*q(1:3)];
end
