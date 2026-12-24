function A = matriz_actitud(q) %#codegen
%MATRIZ_ACTITUD A(q): componentes de referencia -> componentes del cuerpo.
%   q = [q1;q2;q3;q4] con el escalar al final. Igual a quat2dcm([q4 q1 q2 q3]).
v = q(1:3); s = q(4);
vx = [0 -v(3) v(2); v(3) 0 -v(1); -v(2) v(1) 0];
A = (s^2 - v'*v)*eye(3) - 2*s*vx + 2*(v*v');
end
