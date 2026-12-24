function [t, x] = simular_ode45(P, t)
%SIMULAR_ODE45 Integra el escenario con ode45. x tiene una fila por instante.
if nargin < 2, t = linspace(0, P.duracion, 1001)'; end
op = odeset('RelTol', 1e-10, 'AbsTol', 1e-12);
x0 = [P.q0; P.w0; zeros(3,1)];
if P.modo == 2, op.MaxStep = 0.1; end    % para no saltarse las saturaciones
[t, x] = ode45(@(t, x) dinamica_actitud(t, x, P), t, x0, op);
end
