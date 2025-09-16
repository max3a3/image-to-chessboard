var P = (e, t, n) =>
  new Promise((o, s) => {
    var r = (e) => {
        try {
          a(n.next(e));
        } catch (e) {
          s(e);
        }
      },
      i = (e) => {
        try {
          a(n.throw(e));
        } catch (e) {
          s(e);
        }
      },
      a = (e) => (e.done ? o(e.value) : Promise.resolve(e.value).then(r, i));
    a((n = n.apply(e, t)).next());
  });
let processingImage = !1,
  logsData = {};
function isNumber(e) {
  return (
    ("string" == typeof e || "number" == typeof e) &&
    "number" == typeof parseInt(`${e}`) &&
    !isNaN(parseInt(`${e}`))
  );
}
function parseFenFromArray(e) {
  const t = [];
  for (let n = 0; n < 8; n++) {
    const o = [];
    for (let t = 0; t < 8; t++) {
      const s = e[8 * n + t];
      "s" === s || " " === s || isNumber(s)
        ? 0 !== o.length && isNumber(o[o.length - 1])
          ? (o[o.length - 1] = parseInt(`${o[o.length - 1]}`) + 1)
          : o.push(1)
        : o.push(s);
    }
    t.push(o.join(""));
  }
  const n = [...t]
    .reverse()
    .map((e) => e.split("").reverse().join(""))
    .join("/");
  return [t.join("/"), n];
}
function showAlert(e) {
  (document.getElementById("alertModalBody").innerHTML = e),
    new bootstrap.Modal(document.getElementById("alertModal")).show();
}
function convertPositionToFen(e) {
  let t = [];
  const n = ["a", "b", "c", "d", "e", "f", "g", "h"];
  for (let o = 8; o >= 1; o--) {
    let s = 0,
      r = "";
    for (let t of n) {
      let n = t + o;
      if (e[n]) {
        s > 0 && ((r += s), (s = 0));
        let t = e[n],
          o = "";
        (o =
          "w" === t[0]
            ? t[1].toUpperCase()
            : "b" === t[0]
            ? t[1].toLowerCase()
            : t),
          (r += o);
      } else s++;
    }
    s > 0 && (r += s), t.push(r);
  }
  return t.join("/");
}
function updateFenStringFromBoard() {
  const e = document.getElementById("fenString"),
    t = convertPositionToFen(board.position());
  e.value = t;
}
function addTouchHandlers() {
  let e = !1;
  jQuery("#board").on(
    "touchstart",
    ".spare-pieces-7492f .piece-417db, .square-55d63 .piece-417db",
    function (t) {
      e = !0;
    }
  ),
    jQuery("#board").on("touchend", function () {
      e = !1;
    }),
    jQuery("#board").on("touchmove", function (t) {
      e && t.preventDefault();
    }),
    jQuery("#board").on("contextmenu", function (e) {
      e.preventDefault();
    });
}
function setBoardSize() {
  var e = document.getElementById("board"),
    t = Math.floor(0.9 * window.innerWidth);
  e.style.width = Math.min(t, 400) + "px";
}
document.addEventListener("DOMContentLoaded", function () {
  setBoardSize(),
    (window.board = Chessboard("board", {
      position: "blank",
      pieceTheme: "https://chessboardjs.com/img/chesspieces/alpha/{piece}.png",
      dropOffBoard: "trash",
      sparePieces: !0,
      draggable: !0,
      onDragStart: function (e, t, n, o) {
        if (processingImage) return !1;
      },
      onDrop: function (e, t, n, o, s, r) {
        "offboard" === t && setTimeout(updateFenStringFromBoard, 0);
      },
      onSnapEnd: function (e) {
        updateFenStringFromBoard();
      },
    })),
    addTouchHandlers();
  const e = document.getElementById("imageUpload"),
    t = document.getElementById("processImageBtn"),
    n = document.getElementById("infoBtn"),
    o = document.getElementById("logsBtn"),
    s = document.getElementById("imagePreview"),
    r = document.getElementById("analyseBtn"),
    i = document.getElementById("makePuzzleBtn"),
    a = {
      mobilenetInputSize: 224,
      models: {},
      loadModels() {
        return P(this, null, function* () {
          try {
            const [e, t, n] = yield Promise.all([
              tf.loadGraphModel(
                "https://cdn.jsdelivr.net/gh/anandjoshi91/cdn-assets@main/chess-board-to-fen/nn-v1/detection_model/model.json"
              ),
              tf.loadLayersModel(
                "https://cdn.jsdelivr.net/gh/anandjoshi91/cdn-assets@main/chess-board-to-fen/nn-v1/classification_model/model.json"
              ),
              tf.loadGraphModel(
                "https://cdn.jsdelivr.net/gh/anandjoshi91/cdn-assets@main/chess-board-to-fen/nn-v1/mobilenet/model.json"
              ),
            ]);
            e.execute(tf.zeros(e.inputs[0].shape)),
              n.predict(
                tf.zeros([1, a.mobilenetInputSize, a.mobilenetInputSize, 3])
              ),
              (this.models.detectionModel = e),
              (this.models.classificationModel = t),
              (this.models.mobilenetFeatureVector = n);
          } catch (e) {
            console.error("Error loading models:", e),
              showAlert(
                "Sorry we were unable to load additional resources required to do this magic ! Please refresh the page and try again after sometime"
              );
          }
        });
      },
      detection: {
        modelShape: [640, 640],
        numberOfClasses: 1,
        preprocess(e, t, n) {
          let o = 0,
            s = 0;
          return [
            tf.tidy(() => {
              const r = tf.browser.fromPixels(e),
                [i, a] = r.shape.slice(0, 2),
                d = Math.max(a, i),
                l = r.pad([
                  [0, d - i],
                  [0, d - a],
                  [0, 0],
                ]);
              return (
                (o = d / a),
                (s = d / i),
                tf.image.resizeBilinear(l, [t, n]).div(255).expandDims(0)
              );
            }),
            o,
            s,
          ];
        },
        detectChessboards(e, t) {
          return P(this, null, function* () {
            tf.engine().startScope();
            const [n, o] = this.modelShape,
              [s, r, i] = this.preprocess(e, n, o),
              a = tf.keep(s.clone()),
              d = t.execute(s),
              l = d.transpose([0, 2, 1]),
              c = tf.tidy(() => {
                const e = l.slice([0, 0, 2], [-1, -1, 1]),
                  t = l.slice([0, 0, 3], [-1, -1, 1]),
                  n = l.slice([0, 0, 0], [-1, -1, 1]).sub(e.div(2)),
                  o = l.slice([0, 0, 1], [-1, -1, 1]).sub(t.div(2));
                return tf
                  .concat([o, n, tf.add(o, t), tf.add(n, e)], 2)
                  .squeeze();
              }),
              [u, h] = tf.tidy(() => {
                const e = l
                  .slice([0, 0, 4], [-1, -1, this.numberOfClasses])
                  .squeeze([0]);
                return [e.max(1), e.argMax(1)];
              }),
              m = yield tf.image.nonMaxSuppressionAsync(c, u, 500, 0.45, 0.2),
              g = c.gather(m, 0).dataSync(),
              p = u.gather(m, 0).dataSync();
            tf.dispose([d, l, c, u, h, m]), tf.engine().endScope();
            const f = e.naturalWidth,
              b = e.naturalHeight;
            let y = null,
              w = null;
            for (let e = 0; e < p.length; e++) {
              const t = 4 * e,
                n = g[t],
                o = g[t + 1],
                s = g[t + 2],
                a = g[t + 3],
                d = a - o,
                l = s - n,
                c = l / d;
              if (c < 0.7 || c > 1.3) continue;
              w = { x: o, y: n, width: d, height: l };
              const u = (o / 640) * (f * (1 / r)),
                h = (n / 640) * (b * (1 / i));
              y = {
                bbox: {
                  x: u,
                  y: h,
                  width: (a / 640) * (f * (1 / r)) - u,
                  height: (s / 640) * (b * (1 / i)) - h,
                },
              };
              break;
            }
            return (
              y ||
                ((y = { bbox: { x: 0, y: 0, width: f, height: b } }),
                (w = { x: 0, y: 0, width: 640, height: 640 })),
              { detection: y, processedTensor: a, processedBox: w }
            );
          });
        },
      },
      classification: {
        chessPiecesLookup: {
          0: "p",
          1: "r",
          2: "n",
          3: "b",
          4: "q",
          5: "k",
          6: "P",
          7: "R",
          8: "N",
          9: "B",
          10: "Q",
          11: "K",
          12: "s",
        },
        pieceKeys: [
          "0",
          "1",
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9",
          "10",
          "11",
          "12",
        ],
        classifyCanvas(e) {
          const t = document.createElement("canvas");
          let n = "",
            o = "";
          return (
            tf.tidy(() => {
              const s = this.extractTileFeatures(e, t),
                r = this.classifyTiles(s);
              [n, o] = parseFenFromArray(r);
            }),
            [n, o]
          );
        },
        extractTileFeatures(e, t) {
          const n = e.getContext("2d"),
            o = [],
            s = e.width / 8,
            r = e.height / 8;
          for (let e = 0; e < 64; e++) {
            const i = e % 8,
              d = Math.floor(e / 8);
            (t.width = s), (t.height = r);
            const l = i * s,
              c = d * r,
              u = n.getImageData(l, c, s, r);
            t.getContext("2d").putImageData(u, 0, 0);
            const h = this.calculateFeaturesOnCurrentTile(
              t,
              a.models.mobilenetFeatureVector
            );
            o.push(h);
          }
          return o;
        },
        classifyTiles(e) {
          const t = [];
          return (
            e.forEach((e, n) => {
              const o = a.models.classificationModel
                .predict(e.expandDims())
                .squeeze()
                .arraySync();
              let s = o[0],
                r = 0;
              for (let e = 1; e < o.length; e++)
                o[e] > s && ((s = o[e]), (r = e));
              this.pieceKeys.forEach((e) => {
                parseInt(e) === r &&
                  t.push(this.chessPiecesLookup[r.toString()]);
              });
            }),
            t
          );
        },
        calculateFeaturesOnCurrentTile: (e, t) =>
          tf.tidy(() => {
            const n = tf.browser.fromPixels(e),
              o = tf.image
                .resizeBilinear(
                  n,
                  [a.mobilenetInputSize, a.mobilenetInputSize],
                  !0
                )
                .div(255);
            return t.predict(o.expandDims()).squeeze();
          }),
      },
    };
  e.addEventListener("change", function (e) {
    (t.disabled = !0),
      s.classList.remove("bordered"),
      (document.getElementById("fenString").value = ""),
      board.clear && board.clear(),
      board.position("blank");
    const n = document.getElementById("processedImage");
    n && n.remove();
    const o = e.target.files[0];
    if (!o) return;
    const r = new FileReader();
    (r.onload = function (e) {
      (s.src = e.target.result),
        (s.style.display = "block"),
        (s.onload = function () {
          (t.disabled = !1), s.classList.add("bordered");
        });
    }),
      r.readAsDataURL(o);
  }),
    t.addEventListener("click", function () {
      return P(this, null, function* () {
        if (!s || !s.src)
          return void showAlert("Please upload an image first.");
        if (
          !a.models.detectionModel ||
          !a.models.classificationModel ||
          !a.models.mobilenetFeatureVector
        )
          return void showAlert(
            "Resources required to do this magic are loading, please hold on for few more seconds !"
          );
        (processingImage = !0), (t.disabled = !0);
        const e = t.innerHTML;
        (t.innerHTML =
          '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Processing...'),
          s.complete ||
            (yield new Promise((e) => {
              s.onload = e;
            }));
        try {
          const {
            detection: e,
            processedTensor: t,
            processedBox: n,
          } = yield a.detection.detectChessboards(s, a.models.detectionModel);
          yield (function (e, t) {
            return P(this, null, function* () {
              let n = document.getElementById("processedImage");
              n ||
                ((n = document.createElement("canvas")),
                (n.id = "processedImage"),
                (n.width = 640),
                (n.height = 640),
                (n.style.display = "none"),
                s.parentNode.insertBefore(n, s.nextSibling));
              const o = n.getContext("2d");
              o.clearRect(0, 0, n.width, n.height);
              const r = e.squeeze();
              yield tf.browser.toPixels(r, n);
              const i = o.getImageData(t.x, t.y, t.width, t.height);
              (n.width = t.width),
                (n.height = t.height),
                o.putImageData(i, 0, 0),
                e.dispose();
            });
          })(t, n);
          const r = document.getElementById("processedImage"),
            [i, d] = a.classification.classifyCanvas(r);
          (document.getElementById("fenString").value = i),
            board.position(i),
            (logsData = {
              detection: e,
              processedBox: n,
              regularFen: i,
              reversedFen: d,
            }),
            (o.style.display = "inline-block");
        } catch (e) {
          console.error(e),
            showAlert(
              `Sorry we ran into an issue while processing your image. Error ${e}`
            );
        } finally {
          (t.disabled = !1), (t.innerHTML = e), (processingImage = !1);
        }
      });
    }),
    r.addEventListener("click", function () {
      const e = document.getElementById("fenString").value.trim();
      if (!e) return void showAlert("No FEN string available to analyse.");
      const t = e + " w KQkq - 0 1";
      window.open(`/chess-next-move/?fen=${encodeURIComponent(t)}`, "_blank");
    }),
    i.addEventListener("click", function () {
      const e = document.getElementById("fenString").value.trim();
      if (!e) return void showAlert("No FEN string available to analyse.");
      const t = e + " w KQkq - 0 1";
      window.open(`/my-chess-puzzle/?fen=${encodeURIComponent(t)}`, "_blank");
    }),
    n.addEventListener("click", function () {
      showAlert(
        "How It Works:<br><br>1. Upload a clear <b>2D chess image</b> (e.g., from online games). <a href='https://onlinequicktool.com/chess-next-move/?fen=r1bqkbnr%2Fpppp1ppp%2F2n5%2F4p3%2F3P4%2F5N2%2FPPP1PPPP%2FRNBQKB1R%20w%20KQkq%20-%200%201' target='_blank'>Example</a><br><br>2. If the board isn't set up correctly, try a higher quality image or crop out extras.<br><br>3. This <b>experimental</b> tool might need tweaks—feedback is welcome <a href='/contact' target='_blank'>here</a>.<br><br>4. If detection fails, set up the board manually and analyze it.<br><br>Thanks for using the tool!"
      );
    }),
    o.addEventListener("click", function () {
      const e = document.getElementById("logsModalBody");
      e.innerHTML = "";
      let t = `<p><strong>Detection Bounding Box:</strong> x: ${logsData.detection.bbox.x.toFixed(
        2
      )}, y: ${logsData.detection.bbox.y.toFixed(
        2
      )}, width: ${logsData.detection.bbox.width.toFixed(
        2
      )}, height: ${logsData.detection.bbox.height.toFixed(2)}</p>`;
      (t += `<p><strong>Processed Box (model space):</strong> x: ${logsData.processedBox.x.toFixed(
        2
      )}, y: ${logsData.processedBox.y.toFixed(
        2
      )}, width: ${logsData.processedBox.width.toFixed(
        2
      )}, height: ${logsData.processedBox.height.toFixed(2)}</p>`),
        (t += `<p><strong>FEN String:</strong> ${logsData.regularFen}</p>`);
      const n = document.getElementById("processedImage");
      if (n) {
        const o = document.createElement("canvas"),
          s = 150,
          r = s / n.width,
          i = n.height * r;
        (o.width = s),
          (o.height = i),
          o.getContext("2d").drawImage(n, 0, 0, n.width, n.height, 0, 0, s, i),
          (t += "<p><strong>Processed Image (scaled):</strong></p>"),
          (t +=
            "Consider cropping or uploading a higher-quality image if the chessboard is not correctly identified in your image.<br/><br/>"),
          (e.innerHTML = t),
          e.appendChild(o);
      } else e.innerHTML = t;
      new bootstrap.Modal(document.getElementById("logsModal")).show();
    }),
    a.loadModels(),
    window.addEventListener("resize", function () {
      setBoardSize(),
        window.board && window.board.resize && window.board.resize(),
        addTouchHandlers();
    });
});
