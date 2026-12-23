import ExpoModulesCore
import PencilKit

public final class HandwritingModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Handwriting")

    Constant("isSupported") {
      #if compiler(>=6.4)
      if #available(iOS 27.0, *) { return true }
      #endif
      return false
    }

    AsyncFunction("recognize") { (lines: [[Double]]) async -> String? in
      #if compiler(>=6.4)
      if #available(iOS 27.0, *) {
        let pen = PKInk(.pen, color: .black)
        let start = Date()
        var elapsed: TimeInterval = 0
        var strokes: [PKStroke] = []
        for line in lines {
          guard !line.isEmpty, line.count.isMultiple(of: 2) else { continue }
          // The canvas keeps geometry only. Give PencilKit a consistent sample order.
          let points = stride(from: 0, to: line.count, by: 2).map { index in
            PKStrokePoint(
              location: CGPoint(x: line[index], y: line[index + 1]),
              timeOffset: Double(index / 2) / 120,
              size: CGSize(width: 3, height: 3),
              opacity: 1, force: 1, azimuth: 0, altitude: .pi / 2
            )
          }
          let path = PKStrokePath(controlPoints: points, creationDate: start.addingTimeInterval(elapsed))
          strokes.append(PKStroke(ink: pen, path: path))
          elapsed += Double(points.count) / 120 + 0.1
        }
        let recognizer = PKStrokeRecognizer()
        await recognizer.updateDrawing(PKDrawing(strokes: strokes))
        return await recognizer.recognizedText()
      }
      #endif
      return nil
    }
  }
}
