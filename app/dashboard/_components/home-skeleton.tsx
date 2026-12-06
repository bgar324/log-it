import homeStyles from "../home.module.css";

function HomeTextStub({ width }: { width: string }) {
  return <span className={`${homeStyles.textStub} motion-skeleton`} style={{ width }} />;
}

export function HomeSkeleton() {
  return (
    <div className={homeStyles.home} aria-hidden="true">
      <div className={homeStyles.dateRow}>
        <h1 className={homeStyles.day}><HomeTextStub width="4.2em" /></h1>
      </div>
      <div className={homeStyles.mainColumn}>
        <section className={homeStyles.today}>
          <p className={homeStyles.lead}>
            <HomeTextStub width="5.8em" /><br />
            <HomeTextStub width="9.4em" />
          </p>
          <div className={`${homeStyles.primary} ${homeStyles.primarySkeleton}`}>
            <HomeTextStub width="5.75em" />
            <HomeTextStub width="1em" />
          </div>
        </section>
      </div>
      <section className={homeStyles.plan}>
        <div className={homeStyles.sectionHead}><h2><HomeTextStub width="7.8em" /></h2></div>
        <div className={homeStyles.planList}>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className={homeStyles.exercise}>
              <h3 className={homeStyles.exerciseName}><HomeTextStub width={index % 2 ? "8.4em" : "10em"} /></h3>
              <p className={`${homeStyles.exerciseSentence} w-full`}>
                <HomeTextStub width="94%" /><br />
                <HomeTextStub width={index === 0 ? "88%" : "73%"} />
                {index === 0 ? <span className="min-[480px]:hidden min-[900px]:inline min-[1100px]:hidden"><br /><HomeTextStub width="25%" /></span> : null}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
