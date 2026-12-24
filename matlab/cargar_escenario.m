function P = cargar_escenario(id)
%CARGAR_ESCENARIO Lee web/escenarios.json y arma la estructura numérica P.
%   P = CARGAR_ESCENARIO('maniobra'). Escenarios: libre, frenado, maniobra, nadir.
%   Es el mismo archivo que usa el laboratorio web. Los cuaterniones de P van
%   como en Markley y Crassidis: escalar al final.
aqui = fileparts(mfilename('fullpath'));
D = jsondecode(fileread(fullfile(aqui, '..', 'web', 'escenarios.json')));
if ~isfield(D.escenarios, id)
    error('cargar_escenario:desconocido', 'No existe "%s". Opciones: %s.', id, ...
        strjoin(fieldnames(D.escenarios), ', '));
end
e = D.escenarios.(id); s = D.satelite; o = D.orbita;

P = struct('J', diag(s.J), 'torqueMaxRueda', s.torqueMaxRueda, ...
    'momentoMaxRueda', s.momentoMaxRueda, 'dipoloMax', s.dipoloMax, ...
    'mu', o.mu, 'radioTierra', o.radioTierra, 'altura', o.altura, ...
    'inclinacion', deg2rad(o.inclinacionGrados), 'B0', o.B0, ...
    'modo', e.modo, 'gradiente', e.gradiente, 'duracion', e.duracion, 'paso', e.paso, ...
    'kp', e.kp, 'kd', e.kd, 'k', e.k, 'caminoCorto', e.caminoCorto, ...
    'q0', [0;0;0;1], 'w0', [0;0;0], 'qRef', e.qRef / norm(e.qRef));

if ischar(e.q0)   % "orbital": alineado con LVLH más un desvío inicial
    [~, ~, rhat, vhat, n] = ambiente(0, P);
    o3 = -rhat; o2 = -cross(rhat, vhat); A_oi = [cross(o2, o3), o2, o3]';
    d = deg2rad(e.desvioGrados); th = norm(d); giro = [0;0;0;1];
    if th > 0, giro = [d/th*sin(th/2); cos(th/2)]; end
    qm = dcm2quat(A_oi);                       % MATLAB: escalar primero
    P.q0 = producto_q(giro, [qm(2:4) qm(1)]');
    P.w0 = matriz_actitud(giro) * [0; -n; 0];
else
    P.q0 = e.q0 / norm(e.q0);
    P.w0 = e.w0;
end
end
