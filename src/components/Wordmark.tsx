/**
 * Painted the way it goes on a tailgate: the invocation on top, the name in
 * the middle, the route underneath. Set in type rather than shipped as an
 * image so it stays crisp and translatable.
 */
export function Wordmark() {
  return (
    <div className="wordmark">
      <p className="wordmark-horn">
        <span className="wordmark-rule" aria-hidden="true" />
        Horn <em>OK</em> Please
        <span className="wordmark-rule" aria-hidden="true" />
      </p>

      <h1 className="wordmark-name">
        Truck<span>Wala</span>
      </h1>

      <p className="wordmark-sub">
        <span className="deva">रात भर का सफ़र</span> · highway lo-fi
      </p>
    </div>
  );
}
