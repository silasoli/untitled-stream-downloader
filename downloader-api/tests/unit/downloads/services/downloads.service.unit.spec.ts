import { DownloadRunnerService } from '../../../../src/downloads/services/download-runner.service';
import { DownloadsService } from '../../../../src/downloads/services/downloads.service';
import {
  ProjectFolder,
  ProjectFolderService,
} from '../../../../src/downloads/services/project-folder.service';
import { RunStateService } from '../../../../src/downloads/services/run-state.service';

const LIST = {
  project: 'Demo',
  id: 'abc123',
  tracks: [{ position: 1, id: 't1', title: 'A', file: 'a.mp3', url: 'link' }],
};

describe('DownloadsService', () => {
  it('should refuse everything while a run is being prepared', async () => {
    let finishPreparing: (folder: ProjectFolder) => void = () => undefined;
    const service = new DownloadsService(
      new RunStateService(),
      {
        findSaved: () => Promise.resolve(new Set()),
        prepare: () => new Promise((resolve) => (finishPreparing = resolve)),
      } as unknown as ProjectFolderService,
      {
        missingTracks: () => [],
        run: () => Promise.resolve(),
      } as unknown as DownloadRunnerService,
    );
    const starting = service.start(LIST);
    await Promise.resolve();

    const refusal = { response: { id: 'DWN-002' } };
    await expect(service.clear()).rejects.toMatchObject(refusal);
    await expect(service.start(LIST)).rejects.toMatchObject(refusal);
    await expect(service.retry({})).rejects.toMatchObject(refusal);

    finishPreparing({} as ProjectFolder);
    await starting;
    await expect(service.clear()).resolves.toBeUndefined();
  });
});
