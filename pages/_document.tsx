import Document, {
  Html,
  Head,
  Main,
  NextScript,
} from "next/document";

export default class MyDocument extends Document {
  render() {
    return (
      <Html lang="en">
        <Head>
          <link rel="manifest" href="/manifest.json" />
          <meta name="theme-color" content="#F7F9FC" />
          <link rel="icon" href="/prototypenext.svg" />
          <link
            rel="apple-touch-icon"
            href="/images/icons/s3-mini-logo.png"
          />
        </Head>

        <body>
          <Main />
          <NextScript />
          <div id="notifications"></div>
        </body>
      </Html>
    );
  }
}
