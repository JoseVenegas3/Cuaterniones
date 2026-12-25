function S = estado_mision() %#codegen
%ESTADO_MISION Memoria inicial del software de vuelo.
%   modo: 0 frenar, 1 paneles al Sol, 2 cámara a Chile, 3 seguro.
S = struct('modo', 0, 'tModo', 0, 'listo', false, 'q', [0;0;0;1], 'beta', zeros(3,1), ...
    'C', zeros(6), 'w', zeros(3,1), 'nis', 0, 'malos', 0, 'perdidos', 0);
end
