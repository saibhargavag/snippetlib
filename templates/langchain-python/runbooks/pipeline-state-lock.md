# Terraform state lock in pipelines

If a pipeline fails with `Error acquiring the state lock`, check for a running job.
Break the blob lease only when no apply is running.
