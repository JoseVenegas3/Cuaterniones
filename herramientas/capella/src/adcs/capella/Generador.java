package adcs.capella;

import java.io.File;
import java.util.*;
import org.eclipse.core.runtime.*;
import org.eclipse.emf.common.util.Diagnostic;
import org.eclipse.emf.ecore.EObject;
import org.eclipse.emf.transaction.TransactionalEditingDomain;
import org.eclipse.equinox.app.IApplicationContext;
import org.eclipse.sirius.business.api.dialect.DialectManager;
import org.eclipse.sirius.business.api.query.DRepresentationQuery;
import org.eclipse.sirius.business.api.session.Session;
import org.eclipse.sirius.common.tools.api.resource.ImageFileFormat;
import org.eclipse.sirius.diagram.*;
import org.eclipse.sirius.diagram.sequence.SequenceDDiagram;
import org.eclipse.sirius.diagram.sequence.business.internal.refresh.RefreshLayoutCommand;
import org.eclipse.sirius.diagram.ui.business.api.view.SiriusGMFHelper;
import org.eclipse.sirius.ui.business.api.dialect.*;
import org.eclipse.sirius.ui.business.api.viewpoint.ViewpointSelection;
import org.eclipse.sirius.viewpoint.*;
import org.eclipse.sirius.viewpoint.description.RepresentationDescription;
import org.eclipse.swt.widgets.Display;
import org.polarsys.capella.common.ef.command.AbstractReadWriteCommand;
import org.polarsys.capella.common.helpers.TransactionHelper;
import org.polarsys.capella.core.commandline.core.ui.AbstractWorkbenchCommandLine;
import org.polarsys.capella.core.data.capellamodeller.*;
import org.polarsys.capella.core.data.cs.BlockArchitecture;
import org.polarsys.capella.core.data.cs.Part;
import org.polarsys.capella.core.data.fa.*;
import org.polarsys.capella.core.data.oa.Entity;
import org.polarsys.capella.core.data.pa.*;
import org.polarsys.capella.core.diagram.helpers.*;
import org.polarsys.capella.core.model.helpers.BlockArchitectureExt;
import org.polarsys.capella.core.platform.sirius.ui.actions.CapellaValidateAction;
import org.polarsys.capella.core.platform.sirius.ui.project.operations.ProjectSessionCreationHelper;
import org.polarsys.capella.core.sirius.analysis.*;
import org.polarsys.capella.core.sirius.ui.helper.SessionHelper;

/** Crea el proyecto ADCS_6U con el motor de Capella, sin abrir su ventana. Ver herramientas/capella/generar.sh. */
public class Generador extends AbstractWorkbenchCommandLine {
  private static final IProgressMonitor QUIETO = new NullProgressMonitor();
  private Session sesion;
  private final List<DRepresentation> vistas = new ArrayList<>();

  @Override public void parseContext(IApplicationContext c) { }
  @Override public void checkArgs(IApplicationContext c) { }
  @Override public void prepare(IApplicationContext c) { }

  @Override
  protected IStatus executeWithinWorkbench() {
    try {
      File salida = new File(System.getProperty("adcs.salida")), imagenes = new File(System.getProperty("adcs.imagenes"));
      sesion = new ProjectSessionCreationHelper(false, true).createFullProject("ADCS_6U", new Path(salida.getAbsolutePath()), List.of(), ViewpointSelection.getViewpoints("capella"), QUIETO);
      Project proyecto = SessionHelper.getCapellaProject(sesion);
      Modelo m = new Modelo((SystemEngineering) proyecto.getOwnedModelRoots().get(0));
      ejecutar(m::armar);
      System.out.println("modelo armado");
      diagramas(m);
      sesion.save(QUIETO);
      vaciar();
      new Validar().correr(proyecto);
      for (DRepresentation v : vistas) {
        File f = new File(imagenes, v.getName().replaceAll("[\\[\\]¿?:/]", "").trim().replace(' ', '-') + ".svg");
        DialectUIManager.INSTANCE.export(v, sesion, new Path(f.getAbsolutePath()), new ExportFormat(ExportFormat.ExportDocumentFormat.NONE, ImageFileFormat.SVG), QUIETO, false);
        vaciar();
      }
      sesion.save(QUIETO);
      System.out.println("LISTO: " + vistas.size() + " vistas");
      sesion.close(QUIETO);
      return Status.OK_STATUS;
    } catch (Throwable e) {
      e.printStackTrace(System.out);
      return new Status(IStatus.ERROR, "adcs.capella", String.valueOf(e), e);
    }
  }

  private void ejecutar(Runnable r) {
    Throwable[] error = new Throwable[1];
    TransactionHelper.getExecutionManager(sesion).execute(new AbstractReadWriteCommand() {
      @Override public void run() {
        try { r.run(); } catch (Throwable e) { error[0] = e; }
      }
    });
    if (error[0] != null) throw new RuntimeException(error[0]);
  }

  private void ordenarSecuencia(DDiagram g) {
    TransactionalEditingDomain d = sesion.getTransactionalEditingDomain();
    d.getCommandStack().execute(new RefreshLayoutCommand(d, SiriusGMFHelper.getGmfDiagram(g, sesion), true, true));
  }

  /** Las mismas reglas que el botón Validate Model. */
  private static final class Validar extends CapellaValidateAction {
    void correr(Project p) {
      selectedObjects = List.of(p);
      domain = TransactionHelper.getExecutionManager(p).getEditingDomain();
      int[] n = new int[5];
      for (Diagnostic d : validate(QUIETO).getChildren()) contar(d, n);
      System.out.println("VALIDACIÓN: " + n[4] + " errores, " + n[2] + " advertencias, " + n[1] + " informaciones");
    }
    private void contar(Diagnostic d, int[] n) {
      if (!d.getChildren().isEmpty()) { for (Diagnostic h : d.getChildren()) contar(h, n); return; }
      n[Math.min(4, d.getSeverity())]++;
      System.out.println("  regla " + d.getSeverity() + " | " + d.getSource() + " | " + d.getMessage());
    }
  }

  private static void vaciar() {
    while (Display.getCurrent().readAndDispatch()) { }
  }

  private static final List<String> SOLO_FUNCIONES = List.of("hide.connections.filter", "hide.port.realizations.filter", "hide.component.ports.without.exchanges.filter");

  private void diagramas(Modelo m) {
    vista("[OAB] Quién necesita qué", "Operational Entity Blank", m.oa.getOwnedEntityPkg(), componentes(m, m.oa), m.fOA, intercambios(m, m.oa), List.of(), """
        Usuario de las imágenes: 40 40 230 330
        Elegir el lugar: 65 130 180 60
        Usar la imagen: 65 230 180 60
        Centro de operaciones: 480 40 230 330
        Planificar la toma: 505 130 180 60
        Obtener la imagen: 505 230 180 60
        """);
    vista("[CM] Misión y capacidades", "Contextual Mission", m.mision, List.of(), List.of(), List.of(), List.of(), """
        Segmento terreno: 40 40 60 50
        Ambiente espacial: 270 40 60 50
        Cuerpo del satélite: 500 40 60 50
        Subsistema de energía: 730 40 60 50
        Observar la Tierra: 380 190 90 70
        Estabilizar el satélite: 40 370 90 60
        Apuntar la cámara: 380 370 90 60
        Protegerse de una falla: 700 370 90 60
        """);
    vista("[SDFB] Funciones del sistema", "System Data Flow Blank", raiz(m.sa), m.fSA, List.of(), List.of(), List.of(), """
        Pedir la foto: 420 40 180 60
        Decidir el modo: 1080 40 180 60
        Entregar energía: 1500 40 180 60
        Estimar la actitud: 680 120 180 60
        Dar referencias y perturbar: 40 300 180 60
        Medir: 420 300 180 60
        Calcular el torque: 1080 300 180 120
        Aplicar el torque: 1500 300 180 120
        Girar: 760 510 180 60
        """);
    vista("[SAB] El ADCS y su entorno", "System Architecture Blank", m.sa.getSystem(), componentes(m, m.sa), m.fSA, intercambios(m, m.sa), SOLO_FUNCIONES, """
        Segmento terreno: 30 60 230 120
        Pedir la foto: 55 100 180 60
        Ambiente espacial: 30 300 230 120
        Dar referencias y perturbar: 55 340 180 60
        ADCS: 440 40 1360 400
        Medir: 480 340 180 60
        Estimar la actitud: 800 160 180 60
        Decidir el modo: 1160 100 180 60
        Calcular el torque: 1160 340 180 60
        Aplicar el torque: 1580 340 180 60
        Subsistema de energía: 1920 300 230 120
        Entregar energía: 1945 340 180 60
        Cuerpo del satélite: 960 520 230 120
        Girar: 985 560 180 60
        """);
    vista("[LAB] Arquitectura lógica", "Logical Architecture Blank", m.la.getSystem(), componentes(m, m.la), List.of(), List.of(), List.of(), """
        Segmento terreno: 30 95 180 70
        Ambiente espacial: 30 370 180 70
        ADCS: 360 40 1390 510
        Sensado: 400 360 170 150
        Estimador: 740 230 170 80
        Supervisor: 740 90 170 80
        Controlador: 1080 360 170 150
        Actuación: 1530 360 170 150
        Subsistema de energía: 1890 370 200 70
        Cuerpo del satélite: 960 630 200 80
        """);
    vista("[LAB] Apuntar la cámara", "Logical Architecture Blank", m.la.getSystem(), List.of(m.cadenasLA.get(1)), List.of(), List.of(), SOLO_FUNCIONES, """
        Segmento terreno: 40 60 230 130
        Pedir la foto: 65 105 180 60
        Supervisor: 420 60 230 130
        Generar la referencia: 445 105 180 60
        Controlador: 800 60 230 130
        Calcular el torque de las ruedas: 825 105 180 60
        Actuación: 1180 60 230 130
        Aplicar torque con las ruedas: 1205 105 180 60
        Cuerpo del satélite: 1580 60 230 130
        Girar: 1605 105 180 60
        Del pedido al giro: 65 250 90 24
        """);
    vista("[LDFB] Funciones lógicas", "Logical Data Flow Blank", raiz(m.la), m.fLA, List.of(), List.of(), List.of(), """
        Dar referencias y perturbar: 40 330 180 70
        Medir la dirección del Sol: 400 60 190 70
        Medir el campo magnético: 400 200 190 70
        Medir la actitud con estrellas: 400 340 190 70
        Medir el giro: 400 490 190 80
        Estimar actitud y sesgo: 740 150 180 100
        Pedir la foto: 740 30 180 60
        Generar la referencia: 1080 30 320 70
        Generar la referencia/actitud deseada: S 15
        Generar la referencia/modo: S 85
        Elegir el modo: 1080 250 200 70
        Calcular el torque de las ruedas: 1800 80 190 100
        Calcular el dipolo: 1720 420 190 100
        Aplicar torque con las ruedas: 2160 90 190 80
        Aplicar torque magnético: 2160 430 190 80
        Entregar energía: 2500 260 180 70
        Girar: 1720 620 190 80
        """);
    vista("[MSM] Modos de vuelo", "Mode State Machine", m.modos, List.of(), List.of(), List.of(), List.of(), """
        Despliegue: 40 95 20 20
        Frenado: 220 60 150 80
        Paneles al Sol: 600 60 150 80
        Foto: 1000 60 150 80
        Seguro: 800 300 150 80
        """);
    vista("[ES] Apuntar la cámara", "Component Exchanges Scenario", m.foto, List.of(), List.of(), List.of(), List.of(), "");
    vista("[PAB] Equipos y software", "Physical Architecture Blank", m.pa.getSystem(), List.of(), equipos(m), List.of(), List.of("hide.connections.filter", "hide.component.ports.without.exchanges.filter"), """
        ADCS: 40 40 1500 640
        Giróscopo: 80 90 240 110
        Medición de giro: 95 135 210 50
        Magnetómetro: 80 230 240 110
        Medición de campo: 95 275 210 50
        Sensor de Sol: 80 370 240 110
        Medición de Sol: 95 415 210 50
        Rastreador de estrellas: 80 510 240 110
        Medición de estrellas: 95 555 210 50
        Computador de a bordo: 660 160 270 380
        Software de estimación: 685 215 220 70
        Software de supervisión: 685 320 220 70
        Software de control: 685 425 220 70
        Ruedas de reacción: 1250 160 240 120
        Mando de las ruedas: 1265 210 210 50
        Magnetorques: 1250 420 240 120
        Mando de los magnetorques: 1265 470 210 50
        """);
  }

  private static EObject raiz(BlockArchitecture a) { return BlockArchitectureExt.getRootFunction(a); }

  private static List<EObject> componentes(Modelo m, BlockArchitecture a) {
    List<EObject> l = new ArrayList<>();
    m.x.partes.forEach((c, p) -> { if (BlockArchitectureExt.getRootBlockArchitecture(c) == a) l.add(c instanceof Entity ? c : p); });
    return l;
  }

  private List<EObject> equipos(Modelo m) {
    List<EObject> l = new ArrayList<>();
    software = new ArrayList<>();
    m.x.partes.forEach((c, p) -> {
      if (c instanceof PhysicalComponent f && !c.isActor()) (f.getNature() == PhysicalComponentNature.BEHAVIOR ? software : l).add(p);
    });
    enlaces = new ArrayList<>(((PhysicalComponent) m.pa.getSystem()).getOwnedPhysicalLinks());
    return l;
  }

  private static List<FunctionalExchange> intercambios(Modelo m, BlockArchitecture a) {
    List<FunctionalExchange> l = new ArrayList<>();
    for (FunctionalExchange e : m.x.intercambios) if (BlockArchitectureExt.getRootBlockArchitecture(e) == a) l.add(e);
    return l;
  }

  private List<EObject> software, enlaces;

  /** `contexto` son los elementos que Capella mantiene siempre visibles; funciones e intercambios se insertan una vez. */
  private void vista(String nombre, String tipo, EObject dueno, Collection<? extends EObject> contexto, Collection<? extends EObject> funciones, List<FunctionalExchange> flujos, List<String> filtros, String plano) {
    ejecutar(() -> {
      RepresentationDescription d = DiagramHelper.getService().getDescription(sesion, tipo);
      if (d == null) throw new IllegalStateException("No existe el tipo de diagrama " + tipo);
      DRepresentation v = DialectManager.INSTANCE.createRepresentation(nombre, dueno, d, sesion, QUIETO);
      if (v == null) throw new IllegalStateException("No se pudo crear " + nombre);
      DRepresentationDescriptor r = new DRepresentationQuery(v).getRepresentationDescriptor();
      if (!contexto.isEmpty()) ContextualDiagramHelper.getService().setContextualElements(r, new ArrayList<>(contexto));
      DialectManager.INSTANCE.refresh(v, QUIETO);
      if (!funciones.isEmpty()) {
        DDiagram g = (DDiagram) v;
        if (funciones.iterator().next() instanceof Part) {
          ABServices.getService().showABComponent(new ArrayList<>(funciones), new DDiagramContents(g));
          DialectManager.INSTANCE.refresh(v, QUIETO);
          ABServices.getService().showABComponent(new ArrayList<>(software), new DDiagramContents(g));
          ABServices.getService().showABPhysicalLink(new ArrayList<>(enlaces), new DDiagramContents(g));
        } else if (tipo.contains("Data Flow")) {
          FaServices.getFaServices().showDFContextualElements(new DDiagramContents(g), new ArrayList<>(funciones));
        } else {
          ABServices.getService().showABAbstractFunction(new ArrayList<>(funciones), new DDiagramContents(g));
          CsServices.getService().showABFunctionalExchange(new ArrayList<>(flujos), (DSemanticDecorator) g);
        }
        DialectManager.INSTANCE.refresh(v, QUIETO);
      }
      if (v instanceof DDiagram g) {
        for (String f : filtros)
          g.getActivatedFilters().add(g.getDescription().getFilters().stream().filter(k -> k.getName().equals(f)).findFirst().orElseThrow(() -> new IllegalStateException("No existe el filtro " + f)));
        if (!filtros.isEmpty()) DialectManager.INSTANCE.refresh(v, QUIETO);
        Orden.visibilidad(g, sesion);
      }
      vistas.add(v);
      if (v instanceof DDiagram g) System.out.println(nombre + ": " + g.getNodes().size() + " nodos, " + g.getContainers().size() + " cajas, " + g.getEdges().size() + " líneas");
    });
    if (vistas.get(vistas.size() - 1) instanceof SequenceDDiagram s) ordenarSecuencia(s);
    if (!plano.isEmpty()) ejecutar(() -> new Orden(sesion, plano).aplicar((DDiagram) vistas.get(vistas.size() - 1)));
  }
}
