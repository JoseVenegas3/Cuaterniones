% Construye el modelo y exporta sus diagramas a documentos/img.
raiz = fileparts(fileparts(mfilename('fullpath')));
addpath(fullfile(raiz, 'matlab')); construir_modelo();
P = cargar_escenario('maniobra'); load_system('actitud_satelite');
if ~isfolder(fullfile(raiz, 'documentos', 'img')), mkdir(fullfile(raiz, 'documentos', 'img')); end
for s = {'actitud_satelite', 'simulink-general'; 'actitud_satelite/Dinámica', 'simulink-dinamica'
         'actitud_satelite/Cinemática', 'simulink-cinematica'}'
    print(['-s' s{1}], '-dpng', '-r110', fullfile(raiz, 'documentos', 'img', [s{2} '.png']));
end
close_system('actitud_satelite', 0);
