FROM astrocrpublic.azurecr.io/runtime:3.4-1
# git comes from packages.txt: load_bq reads each forecast's lock commit from the
# mounted repo, which another user owns.
USER root
RUN git config --system --add safe.directory /usr/local/airflow/include/fulltime
USER astro
